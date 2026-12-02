import { useMemo, useState } from 'react'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Field,
  MessageBanner,
  PageHeader,
  Panel,
  PrimaryButton,
  Select,
  TextArea,
  TextInput,
  formatWhen,
} from '../../components/ui'
import { listDecisions, planDecision } from '../../../application/use-cases/tender'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useEditableList } from '../../features/tender/useTenderData'
import { useDraft } from '../../../shared/hooks/useDraft'
import { newId, useActorName } from '../../../shared/hooks/useActor'
import { APP_ID } from '../../../shared/constants/app'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'
import { card } from '../../components/styles'

export default function DecisionsPage() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/decisions')
  const t = useT(APP_ID)
  const [rows, setRows] = useEditableList('decisions', () => listDecisions(tenderRepository))
  const [stage, setStage] = useState('all')
  const [kind, setKind] = useState('all')
  const [deciderFilter, setDeciderFilter] = useState('all')
  const [decision, setDecision] = useDraft('decision.text', '')
  const [decider, setDecider] = useDraft('decision.decider', '')
  const [rationale, setRationale] = useDraft('decision.rationale', '')
  const [inputs, setInputs] = useDraft('decision.inputs', '')
  const [newStage, setNewStage] = useState('Bid/No-Bid')
  const [message, setMessage] = useState<string | null>(null)
  const actor = useActorName()

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (stage !== 'all' && row.stage !== stage) return false
      if (kind !== 'all' && (row.kind ?? row.decision) !== kind) return false
      if (deciderFilter !== 'all' && row.decider !== deciderFilter) return false
      return true
    })
  }, [rows, stage, kind, deciderFilter])

  const stages = [...new Set(rows.map((r) => r.stage))]
  const kinds = [...new Set(rows.map((r) => r.kind ?? r.decision))]
  const deciders = [...new Set(rows.map((r) => r.decider))]

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('decisions.title')}
        subtitle={t('decisions.subtitle')}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <div className={`${card} grid gap-3 p-3 sm:grid-cols-3`}>
        <Field label={t('decisions.decisionType')}>
          <Select value={kind} onChange={setKind}>
            <option value="all">{t('decisions.all')}</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('decisions.stage')}>
          <Select value={stage} onChange={setStage}>
            <option value="all">{t('decisions.all')}</option>
            {stages.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('decisions.decider')}>
          <Select value={deciderFilter} onChange={setDeciderFilter}>
            <option value="all">{t('decisions.all')}</option>
            {deciders.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Panel title={t('decisions.timelinePanel')}>
        <ol className="m-0 space-y-4 p-0 list-none">
          {filtered.map((row, index) => (
            <li key={row.id} className="relative ps-6">
              <span className="absolute start-0 top-1.5 h-2.5 w-2.5 rounded-full bg-aura-primary" />
              {index < filtered.length - 1 ? (
                <span className="absolute bottom-[-1rem] start-[0.3rem] top-4 w-px bg-aura-border" />
              ) : null}
              <p className="m-0 text-xs text-aura-muted">{formatWhen(row.timestamp)}</p>
              <p className="m-0 mt-1 text-sm font-semibold text-aura-text">{row.decision}</p>
              <p className="m-0 mt-1 text-sm text-aura-muted">
                {t('decisions.by', { decider: row.decider })}
                {row.recordedBy && row.recordedBy !== row.decider
                  ? ` · ${t('decisions.recordedBy', { name: row.recordedBy })}`
                  : null}
              </p>
              <p className="m-0 mt-1 text-sm">
                {t('decisions.reason')} <span className="text-aura-text">{row.rationale}</span>
              </p>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel title={t('decisions.createPanel')}>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t('decisions.stage')}>
            <TextInput value={newStage} onChange={setNewStage} />
          </Field>
          <Field label={t('decisions.decision')}>
            <TextInput value={decision} onChange={setDecision} placeholder={t('decisions.decisionPlaceholder')} />
          </Field>
          <Field label={t('decisions.decider')}>
            <TextInput value={decider} onChange={setDecider} />
          </Field>
          <Field label={t('decisions.inputs')}>
            <TextInput value={inputs} onChange={setInputs} placeholder={t('decisions.inputsPlaceholder')} />
          </Field>
        </div>
        <div className="mt-3">
          <Field label={t('decisions.rationale')}>
            <TextArea value={rationale} onChange={setRationale} />
          </Field>
        </div>
        <UpdateOnly>
        <div className="mt-3">
          <PrimaryButton
            onClick={() => {
              const recorded = planDecision({ decision, decider, rationale, inputs })
              if (!recorded.ok) {
                recordAction('decision_record', 'failure')
                setMessage(t('decisions.required'))
                return
              }
              recordAction('decision_record', 'success')
              setRows((prev) => [
                {
                  id: newId('dec'),
                  stage: newStage,
                  decision: recorded.decision,
                  decider: recorded.decider,
                  rationale: recorded.rationale,
                  inputs: recorded.inputs,
                  timestamp: new Date().toISOString(),
                  kind: 'Manual',
                  recordedBy: actor,
                },
                ...prev,
              ])
              setDecision('')
              setRationale('')
              setMessage(t('decisions.recorded'))
            }}
          >
            {t('decisions.create')}
          </PrimaryButton>
        </div>
        </UpdateOnly>
      </Panel>
    </div>
  )
}
