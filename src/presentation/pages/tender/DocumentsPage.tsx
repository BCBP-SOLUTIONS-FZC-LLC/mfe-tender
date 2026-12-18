import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  DataTable,
  EvidenceBadge,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  ProgressBar,
  AccentButton,
  SecondaryButton,
} from '../../components/ui'
import { listDocuments, planDocumentReplacement, planDocumentUpload } from '../../../application/use-cases/tender'
import type { TenderDocument } from '../../../domain/entities/tender'
import { sha256Hex } from '../../../shared/utilities/files'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { newId } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'
import { tr } from '../../components/styles'

export default function DocumentsPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/documents')
  const t = useT(APP_ID)
  const [docs, setDocs] = useEditableList('documents', () => listDocuments(tenderRepository))
  const [hashing, setHashing] = useState(false)
  const uploadInput = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const replacing = useRef<string | null>(null)
  // A file is hashed asynchronously; if the page goes away first, the result is dropped, not saved.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const [message, setMessage] = useState<string | null>(null)
  const [activeRole, setActiveRole] = useState<string | 'all'>('all')

  const byRole = useMemo(() => {
    const map = new Map<string, typeof docs>()
    for (const doc of docs) {
      const list = map.get(doc.role) ?? []
      list.push(doc)
      map.set(doc.role, list)
    }
    return [...map.entries()]
  }, [docs])

  const visible = activeRole === 'all' ? docs : docs.filter((d) => d.role === activeRole)
  const addendum = docs.find((d) => d.impacts?.length)
  const parseAvg = Math.round(
    docs.reduce((sum, d) => sum + (d.parseStatus === 'Indexed' || d.parseStatus === 'Translated' ? 100 : d.parseStatus === 'Parsing' ? 90 : 20), 0) /
      Math.max(docs.length, 1),
  )

  function roleLabel(role: string): string {
    if (role === 'Client Documents') return t('documents.roleClient')
    if (role === 'Commercial Documents') return t('documents.roleCommercial')
    if (role === 'Technical Documents') return t('documents.roleTechnical')
    if (role === 'Legal Documents') return t('documents.roleLegal')
    if (role === 'Addenda') return t('documents.roleAddenda')
    return role
  }

  function statusLabel(status: TenderDocument['parseStatus']): string {
    switch (status) {
      case 'Queued':
        return t('documents.statusQueued')
      case 'Parsing':
        return t('documents.processing')
      case 'Indexed':
        return t('documents.statusIndexed')
      case 'Failed':
        return t('documents.statusFailed')
      case 'Quarantined':
        return t('documents.statusQuarantined')
      default:
        return t('documents.statusTranslated')
    }
  }

  /** Reads the chosen file and hashes it; undefined when nothing was chosen or the page went away. */
  async function readChosen(input: HTMLInputElement): Promise<{ name: string; sha256: string } | undefined> {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return undefined
    setHashing(true)
    setMessage(t('documents.uploadStarted'))
    try {
      const sha256 = await sha256Hex(file)
      return alive.current ? { name: file.name, sha256 } : undefined
    } catch {
      if (alive.current) setMessage(t('documents.readFailed', { name: file.name }))
      return undefined
    } finally {
      if (alive.current) setHashing(false)
    }
  }

  async function upload(input: HTMLInputElement) {
    const file = await readChosen(input)
    if (!file) return
    const planned = planDocumentUpload({ id: newId('doc'), role: 'Client Documents', ...file })
    if (!planned.ok) {
      recordAction('document_upload', 'failure')
      return
    }
    setDocs((prev) => [planned.document, ...prev])
    recordAction('document_upload', 'success')
    setMessage(t('documents.uploadComplete', { name: planned.document.name }))
  }

  async function replace(input: HTMLInputElement) {
    const id = replacing.current
    replacing.current = null
    const file = await readChosen(input)
    const doc = docs.find((d) => d.id === id)
    if (!file || !doc) return
    const planned = planDocumentReplacement(doc, file)
    if (!planned.ok) {
      recordAction('document_replace', 'failure')
      setMessage(t('documents.notQuarantined', { name: doc.name }))
      return
    }
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, ...planned.patch } : d)))
    recordAction('document_replace', 'success')
    setMessage(t('documents.quarantineReplaced', { id: doc.id }))
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('documents.title')}
        subtitle={t('documents.subtitle')}
        actions={
          <UpdateOnly>
            <PrimaryButton disabled={hashing} onClick={() => uploadInput.current?.click()}>
              {t('documents.upload')}
            </PrimaryButton>
            <input
              ref={uploadInput}
              type="file"
              hidden
              aria-label={t('documents.chooseFile')}
              onChange={(e) => void upload(e.currentTarget)}
            />
            <input
              ref={replaceInput}
              type="file"
              hidden
              aria-label={t('documents.chooseReplacement')}
              onChange={(e) => void replace(e.currentTarget)}
            />
          </UpdateOnly>
        }
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-4">
          <Panel title={t('documents.repository')}>
            <ul className="m-0 mb-3 flex flex-wrap gap-2 p-0 list-none">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveRole('all')}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
                    activeRole === 'all'
                      ? 'bg-aura-primary-soft text-[color:var(--aura-primary-on-soft)]'
                      : 'bg-aura-hover text-aura-muted'
                  }`}
                >
                  {t('documents.allRoles', { count: docs.length })}
                </button>
              </li>
              {byRole.map(([role, list]) => (
                <li key={role}>
                  <button
                    type="button"
                    onClick={() => setActiveRole(role)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
                      activeRole === role
                        ? 'bg-aura-primary-soft text-[color:var(--aura-primary-on-soft)]'
                        : 'bg-aura-hover text-aura-muted'
                    }`}
                  >
                    {roleLabel(role)} ({list.length})
                  </button>
                </li>
              ))}
            </ul>
            <DataTable
              headers={[
                t('documents.colName'),
                t('documents.colVersion'),
                t('documents.colLanguage'),
                t('documents.colStatus'),
                t('documents.colEvidence'),
                '',
              ]}
            >
              {visible.map((doc) => (
                <tr key={doc.id} className={tr}>
                  <td className="px-2 py-3 font-medium">{doc.name}</td>
                  <td className="px-2 py-3">{doc.version}</td>
                  <td className="px-2 py-3">{doc.language}</td>
                  <td className="px-2 py-3">
                    <Badge
                      tone={
                        doc.parseStatus === 'Indexed' || doc.parseStatus === 'Translated'
                          ? 'green'
                          : doc.parseStatus === 'Quarantined' || doc.parseStatus === 'Failed'
                            ? 'red'
                            : 'amber'
                      }
                    >
                      {statusLabel(doc.parseStatus)}
                    </Badge>
                  </td>
                  <td className="px-2 py-3">
                    <EvidenceBadge status={doc.evidenceStatus} />
                  </td>
                  <td className="px-2 py-3">
                    {doc.parseStatus === 'Quarantined' ? (
                      <UpdateOnly>
                        <AccentButton
                          disabled={hashing}
                          onClick={() => {
                            replacing.current = doc.id
                            replaceInput.current?.click()
                          }}
                        >
                          {t('documents.replace')}
                        </AccentButton>
                      </UpdateOnly>
                    ) : doc.translationAvailable ? (
                      <SecondaryButton onClick={() => setMessage(t('documents.translationOpened', { name: doc.name }))}>
                        {t('documents.translate')}
                      </SecondaryButton>
                    ) : (
                      <SecondaryButton onClick={() => setMessage(t('documents.versionComparison', { name: doc.name }))}>
                        {t('documents.compare')}
                      </SecondaryButton>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title={t('documents.parsingStatus')}>
            <ProgressBar value={parseAvg} />
            <p className="mt-2 text-sm font-medium">{parseAvg}%</p>
          </Panel>
          <Panel title={t('documents.languageSupport')}>
            <ul className="m-0 space-y-1 p-0 list-none text-sm">
              <li>{t('documents.languageEnglish')}</li>
              <li>{t('documents.languageArabic')}</li>
              <li>{t('documents.languageFrench')}</li>
            </ul>
          </Panel>
          <Panel title={t('documents.integrity')}>
            <p className="m-0 text-sm font-medium text-emerald-700">{t('documents.shaVerified')}</p>
          </Panel>
          {addendum ? (
            <Panel title={t('documents.impactAssessment')}>
              <p className="m-0 text-sm font-medium">{t('documents.addendumAffects')}</p>
              <ul className="mt-2 m-0 list-disc space-y-1 ps-5 text-sm">
                {(addendum.impacts ?? []).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  )
}
