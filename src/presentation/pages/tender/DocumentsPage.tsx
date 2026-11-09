import { useMemo, useState } from 'react'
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
  SecondaryButton,
} from '../../../components/tender/ui'
import { tenderRepository } from '../../../app/composition'
import { listDocuments } from '../../../application/tender'
import { UpdateOnly } from '../../../hooks/useTenderAccess'
import { useEditableList } from '../../../hooks/useTenderData'
import { recordAction } from '../../../metrics'
import { newId } from '../../../hooks/useActor'
import { APP_ID } from '../../../i18n'

export default function DocumentsPage() {
  useRouteTemplate('/t/:slug/tenders/:tenderId/documents')
  const t = useT(APP_ID)
  const [docs, setDocs] = useEditableList('documents', () => listDocuments(tenderRepository))
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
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

  function simulateUpload() {
    setUploadProgress(0)
    setMessage(t('documents.uploadStarted'))
    let p = 0
    const timer = window.setInterval(() => {
      p += 20
      setUploadProgress(p)
      if (p >= 100) {
        window.clearInterval(timer)
        setDocs((prev) => [
          {
            id: newId('doc'),
            name: 'New-upload.pdf',
            role: 'Client Documents',
            version: 'v1',
            parseStatus: 'Queued',
            language: 'English',
            translationAvailable: false,
            evidenceStatus: 'Pending',
            sha256: 'f4e291aa…',
          },
          ...prev,
        ])
        recordAction('document_upload', 'success')
        setMessage(t('documents.uploadComplete'))
        setUploadProgress(null)
      }
    }, 200)
  }

  function replaceQuarantined(id: string) {
    setDocs((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              parseStatus: 'Queued',
              evidenceStatus: 'Pending',
              version: `v${Number(d.version.replace(/\D/g, '') || 1) + 1}`,
              name: d.name.replace(/(\.\w+)$/, '-replaced$1'),
            }
          : d,
      ),
    )
    setMessage(t('documents.quarantineReplaced', { id }))
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('documents.title')}
        subtitle={t('documents.subtitle')}
        actions={
          <UpdateOnly>
            <PrimaryButton onClick={simulateUpload}>{t('documents.upload')}</PrimaryButton>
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
                      ? 'bg-aura-primary-soft text-aura-primary'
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
                        ? 'bg-aura-primary-soft text-aura-primary'
                        : 'bg-aura-hover text-aura-muted'
                    }`}
                  >
                    {role} ({list.length})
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
                <tr key={doc.id} className="border-b border-aura-border/70 last:border-0">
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
                      {doc.parseStatus === 'Parsing' ? t('documents.processing') : doc.parseStatus}
                    </Badge>
                  </td>
                  <td className="px-2 py-3">
                    <EvidenceBadge status={doc.evidenceStatus} />
                  </td>
                  <td className="px-2 py-3">
                    {doc.parseStatus === 'Quarantined' ? (
                      <UpdateOnly>
                        <SecondaryButton onClick={() => replaceQuarantined(doc.id)}>
                          {t('documents.replace')}
                        </SecondaryButton>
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
            <ProgressBar value={uploadProgress ?? parseAvg} />
            <p className="mt-2 text-sm font-medium">{uploadProgress ?? parseAvg}%</p>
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
