import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  DataTable,
  EvidenceBadge,
  formatWhen,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  ProgressBar,
  AccentButton,
  SecondaryButton,
} from '../../components/ui'
import {
  describeIngestion,
  listDocuments,
  planDocumentReplacement,
  planDocumentRetry,
  planDocumentRole,
  planDocumentUpload,
  type IngestionAction,
  type IngestionNotice,
} from '../../../application/use-cases/tender'
import type { RoleProposal } from '../../../domain/entities/llm'
import type { IngestionState, TenderDocument } from '../../../domain/entities/tender'
import { copyText, readText, sha256Hex } from '../../../shared/utilities/files'
import { UpdateOnly, useAiDrafting } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { newId } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import { useLlm, useTenderRepository, useTenderTelemetry } from '../../features/tender/services'
import { tr } from '../../components/styles'

/** The roles a person can give a document; an unrecognised stored role shows as stored. */
const ROLES = ['Client Documents', 'Commercial Documents', 'Technical Documents', 'Legal Documents', 'Addenda'] as const

export default function DocumentsPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  const llm = useLlm()
  const ai = useAiDrafting()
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
  /** An upload waiting for the person to confirm the role R&G proposed (R-6). */
  const [pending, setPending] = useState<{ file: { name: string; sha256: string }; proposal: RoleProposal; role: string } | null>(null)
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

  function stateLabel(state: IngestionState): string {
    switch (state) {
      case 'received':
        return t('documents.stateReceived')
      case 'parsing':
        return t('documents.stateParsing')
      case 'indexed':
        return t('documents.stateIndexed')
      case 'superseded':
        return t('documents.stateSuperseded')
      case 'quarantined':
        return t('documents.stateQuarantined')
      default:
        return t('documents.statePurged')
    }
  }

  function noticeText(notice: IngestionNotice, since: string | undefined): string {
    switch (notice) {
      case 'unsupported_format':
        return t('documents.noticeUnsupportedFormat')
      case 'size_exceeded':
        return t('documents.noticeSizeExceeded')
      case 'infected':
        return t('documents.noticeInfected')
      case 'scan_inconclusive':
        return t('documents.noticeScanInconclusive')
      case 'out_of_taxonomy':
        return t('documents.noticeOutOfTaxonomy')
      case 'empty_extraction':
        return t('documents.noticeEmptyExtraction')
      case 'parse_timeout':
        return t('documents.noticeParseTimeout')
      case 'embed_failure':
        return t('documents.noticeEmbedFailure')
      case 'store_failure':
        return t('documents.noticeStoreFailure')
      case 'collection_contract_violation':
        return t('documents.noticeCollectionContract')
      case 'collection_purging':
        return t('documents.noticeCollectionPurging')
      case 'input_contract_violation':
        return t('documents.noticeInputContract')
      case 'limit_exceeded':
        return t('documents.noticeLimitExceeded')
      case 'password_protected':
        return t('documents.noticePasswordProtected')
      case 'corrupt_file':
        return t('documents.noticeCorruptFile')
      case 'source_unavailable':
        return t('documents.noticeSourceUnavailable')
      case 'hold_timeout':
        return t('documents.noticeHoldTimeout')
      case 'stage_timeout':
        return t('documents.noticeStageTimeout')
      case 'unclassified':
        return t('documents.noticeUnclassified')
      case 'hold':
        return t('documents.hold', { since: since ? formatWhen(since) : '' })
      case 'collection_frozen':
        return t('documents.holdCollectionFrozen')
      case 'key_access_denied':
        return t('documents.holdKeyAccessDenied')
      default:
        return t('documents.noticeUnknown')
    }
  }

  function retry(doc: TenderDocument) {
    const planned = planDocumentRetry(doc)
    if (!planned.ok) {
      recordAction('document_retry', 'failure')
      setMessage(t('documents.notQuarantined', { name: doc.name }))
      return
    }
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, ...planned.patch } : d)))
    recordAction('document_retry', 'success')
    setMessage(t('documents.retryRequested', { name: doc.name }))
  }

  function setRole(doc: TenderDocument, role: string) {
    const planned = planDocumentRole(doc, role)
    if (!planned.ok) {
      recordAction('document_set_role', 'failure')
      setMessage(planned.failure === 'role-required' ? t('documents.chooseRole', { name: doc.name }) : t('documents.notQuarantined', { name: doc.name }))
      return
    }
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, ...planned.patch } : d)))
    recordAction('document_set_role', 'success')
    setMessage(t('documents.roleSet', { name: doc.name, role: roleLabel(planned.patch.role) }))
  }

  async function copyDetails(doc: TenderDocument, details: string) {
    try {
      await copyText(`${doc.name} ${doc.version}: ${details}`)
      setMessage(t('documents.detailsCopied', { name: doc.name }))
    } catch {
      setMessage(t('documents.detailsCopyFailed', { name: doc.name, details }))
    }
  }

  /** Reads the chosen file and hashes it; undefined when nothing was chosen or the page went away. */
  async function readChosen(input: HTMLInputElement): Promise<{ name: string; sha256: string; content: string } | undefined> {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return undefined
    setHashing(true)
    setMessage(t('documents.uploadStarted'))
    try {
      const sha256 = await sha256Hex(file)
      const content = await readText(file)
      return alive.current ? { name: file.name, sha256, content } : undefined
    } catch {
      if (alive.current) setMessage(t('documents.readFailed', { name: file.name }))
      return undefined
    } finally {
      if (alive.current) setHashing(false)
    }
  }

  function addDocument(file: { name: string; sha256: string }, role: string) {
    const planned = planDocumentUpload({ id: newId('doc'), role, name: file.name, sha256: file.sha256 })
    if (!planned.ok) {
      recordAction('document_upload', 'failure')
      return
    }
    setDocs((prev) => [planned.document, ...prev])
    recordAction('document_upload', 'success')
    setMessage(t('documents.uploadComplete', { name: planned.document.name }))
  }

  /** R-6 proposes a role; a person confirms it. No proposal, a busy service or any failure adds it with the default role: never a blocker. */
  async function upload(input: HTMLInputElement) {
    const chosen = await readChosen(input)
    if (!chosen) return
    const file = { name: chosen.name, sha256: chosen.sha256 }
    const proposal = ai.allowed && chosen.content ? await llm.proposeRole({ content: chosen.content, filename: chosen.name }).catch(() => undefined) : undefined
    if (!alive.current) return
    if (!proposal) return addDocument(file, 'Client Documents')
    setPending({ file, proposal, role: proposal.role })
    setMessage(null)
  }

  async function replace(input: HTMLInputElement) {
    const id = replacing.current
    replacing.current = null
    const chosen = await readChosen(input)
    const doc = docs.find((d) => d.id === id)
    if (!chosen || !doc) return
    const file = { name: chosen.name, sha256: chosen.sha256 }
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

      {pending ? (
        <Panel title={t('documents.suggestedTitle', { name: pending.file.name })}>
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="rounded-md border border-aura-border bg-aura-surface px-2 py-1 text-sm text-aura-text"
              aria-label={t('documents.chooseRole', { name: pending.file.name })}
              value={pending.role}
              onChange={(e) => setPending({ ...pending, role: e.currentTarget.value })}
            >
              {[...new Set<string>([pending.proposal.role, ...ROLES, ...pending.proposal.alternatives.map((a) => a.role)])].map((role) => (
                <option key={role} value={role}>
                  {role === pending.proposal.role ? `${roleLabel(role)} (${t('documents.suggestedTag')})` : roleLabel(role)}
                </option>
              ))}
            </select>
            <UpdateOnly>
              <PrimaryButton
                onClick={() => {
                  addDocument(pending.file, pending.role)
                  setPending(null)
                }}
              >
                {t('documents.confirmRole')}
              </PrimaryButton>
            </UpdateOnly>
            <SecondaryButton onClick={() => setPending(null)}>{t('documents.cancelUpload')}</SecondaryButton>
          </div>
          {pending.proposal.alternatives.length ? (
            <p className="mt-2 mb-0 text-xs text-aura-muted">
              {t('documents.suggestedAlternatives', { roles: pending.proposal.alternatives.map((a) => roleLabel(a.role)).join(', ') })}
            </p>
          ) : null}
        </Panel>
      ) : null}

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
                    {(() => {
                      const view = doc.ingestion ? describeIngestion(doc.ingestion) : undefined
                      return (
                        <>
                          <Badge
                            tone={
                              view
                                ? view.tone
                                : doc.parseStatus === 'Indexed' || doc.parseStatus === 'Translated'
                                  ? 'green'
                                  : doc.parseStatus === 'Quarantined' || doc.parseStatus === 'Failed'
                                    ? 'red'
                                    : 'amber'
                            }
                          >
                            {view ? stateLabel(view.state) : statusLabel(doc.parseStatus)}
                          </Badge>
                          {view?.notice ? (
                            <p className="m-0 mt-1 max-w-xs text-xs text-aura-muted">{noticeText(view.notice, view.heldSince)}</p>
                          ) : null}
                          {view?.pagesNeedsReview ? (
                            <p className="m-0 mt-1 max-w-xs text-xs text-aura-muted">
                              {t('documents.partlyRead', { count: view.pagesNeedsReview })}
                            </p>
                          ) : null}
                        </>
                      )
                    })()}
                  </td>
                  <td className="px-2 py-3">
                    <EvidenceBadge status={doc.evidenceStatus} />
                  </td>
                  <td className="px-2 py-3">
                    {doc.parseStatus === 'Quarantined' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {(() => {
                          const view = doc.ingestion ? describeIngestion(doc.ingestion) : undefined
                          const actions: readonly IngestionAction[] = view ? view.actions : ['replace_source']
                          return (
                            <>
                              {actions.includes('replace_source') ? (
                                <UpdateOnly>
                                  <AccentButton
                                    disabled={hashing}
                                    onClick={() => {
                                      replacing.current = doc.id
                                      replaceInput.current?.click()
                                    }}
                                  >
                                    {view ? t('documents.actionReplaceFile') : t('documents.replace')}
                                  </AccentButton>
                                </UpdateOnly>
                              ) : null}
                              {actions.includes('supply_role') ? (
                                <UpdateOnly>
                                  <select
                                    className="rounded-md border border-aura-border bg-aura-surface px-2 py-1 text-sm text-aura-text"
                                    aria-label={t('documents.chooseRole', { name: doc.name })}
                                    value=""
                                    onChange={(e) => setRole(doc, e.currentTarget.value)}
                                  >
                                    <option value="">{t('documents.actionSetRole')}</option>
                                    {ROLES.map((role) => (
                                      <option key={role} value={role}>
                                        {roleLabel(role)}
                                      </option>
                                    ))}
                                  </select>
                                </UpdateOnly>
                              ) : null}
                              {actions.includes('retry_later') ? (
                                <UpdateOnly>
                                  <AccentButton onClick={() => retry(doc)}>{t('documents.actionRetry')}</AccentButton>
                                </UpdateOnly>
                              ) : null}
                              {view?.details !== undefined ? (
                                <SecondaryButton onClick={() => void copyDetails(doc, view.details ?? '')}>
                                  {actions.includes('contact_support') ? t('documents.actionContactSupport') : t('documents.copyDetails')}
                                </SecondaryButton>
                              ) : null}
                            </>
                          )
                        })()}
                      </div>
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
            <p className="m-0 mt-3 text-xs text-aura-muted">{t('documents.feedsAiOnly')}</p>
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
