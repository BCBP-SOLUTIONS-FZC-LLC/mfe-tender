import { useState } from 'react'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  Badge,
  DataTable,
  MessageBanner,
  MetricTile,
  PageHeader,
  Panel,
  SecondaryButton,
  formatWhen,
} from '../../components/ui'
import { getSubmission } from '../../../application/use-cases/tender'
import { APP_ID } from '../../../shared/constants/app'
import { useReadFixture } from '../../features/tender/useTenderData'
import { useTenderRepository } from '../../features/tender/services'
import { tr } from '../../components/styles'

export default function SubmissionPage() {
  const tenderRepository = useTenderRepository()
  useRouteTemplate('/t/:slug/tenders/:tenderId/submission')
  const t = useT(APP_ID)
  const record = useReadFixture(() => getSubmission(tenderRepository))
  const [message, setMessage] = useState<string | null>(null)

  if (!record) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={t('submission.title')}
          subtitle={t('submission.subtitle')}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('submission.title')}
        subtitle={t('submission.subtitle')}
      />

      {message ? <MessageBanner tone="info">{message}</MessageBanner> : null}

      <Panel title={t('submission.auditSealed')}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricTile label={t('submission.id')} value={record.id} />
          <MetricTile label={t('submission.submittedBy')} value={record.issuedBy} />
          <MetricTile label={t('submission.time')} value={formatWhen(record.submittedAt)} />
          <MetricTile label={t('submission.channel')} value={record.channel} />
        </div>
      </Panel>

      <Panel title={t('submission.deliveredArtifacts')}>
        <DataTable headers={[t('submission.colArtifact'), t('submission.colSha'), t('submission.colIntegrity'), '']}>
          {record.deliverables.map((d) => (
            <tr key={d.name} className={tr}>
              <td className="px-2 py-3 font-medium">{d.name}</td>
              <td className="px-2 py-3 font-mono text-xs">{d.sha256}</td>
              <td className="px-2 py-3">
                {d.verified ? (
                  <Badge tone="green">{t('submission.verified')}</Badge>
                ) : (
                  <Badge tone="amber">{t('submission.pending')}</Badge>
                )}
              </td>
              <td className="px-2 py-3">
                <SecondaryButton onClick={() => setMessage(t('submission.downloadStarted', { name: d.name }))}>
                  {t('submission.download')}
                </SecondaryButton>
              </td>
            </tr>
          ))}
        </DataTable>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel title={t('submission.snapshot')}>
          <ul className="m-0 list-disc space-y-1 ps-5 text-sm">
            <li>{t('submission.openGaps', { n: record.outstandingGaps })}</li>
            <li>{t('submission.clarifications', { n: record.outstandingClarifications })}</li>
            <li>{t('submission.finalState', { state: record.finalWorkflowState ?? '' })}</li>
          </ul>
        </Panel>
        <Panel title={t('submission.externalInputs')}>
          <ul className="m-0 list-disc space-y-1 ps-5 text-sm">
            {record.externalInputs.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
