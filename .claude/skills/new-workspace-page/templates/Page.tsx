// Template for src/presentation/pages/tender/__Screen__Page.tsx (see ../SKILL.md). Replace the
// placeholders; delete what the screen does not need.
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { EmptyState, PageHeader } from '../../components/ui'
import { list__Screen__ } from '../../../application/use-cases/tender'
import { useReadFixture } from '../../features/tender/useTenderData'
import { UpdateOnly } from '../../features/tender/useTenderAccess'
import { useTenderRepository, useTenderTelemetry } from '../../features/tender/services'
import { APP_ID } from '../../../shared/constants/app'

export default function __Screen__Page() {
  const tenderRepository = useTenderRepository()
  const { recordAction } = useTenderTelemetry()
  useRouteTemplate('/t/:slug/tenders/:tenderId/__path__')
  const t = useT(APP_ID)
  const rows = useReadFixture(() => list__Screen__(tenderRepository)) ?? []

  return (
    <div className="space-y-4">
      <PageHeader title={t('__screen__.title')} subtitle={t('__screen__.subtitle')} />
      {rows.length === 0 ? (
        <EmptyState title={t('__screen__.emptyTitle')} message={t('__screen__.emptyMessage')} />
      ) : (
        <ul className="m-0 list-none space-y-2 ps-0">
          {rows.map((row) => (
            <li key={row.id} className="text-start text-sm">
              {row.id}
            </li>
          ))}
        </ul>
      )}
      <UpdateOnly>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => recordAction('__screen___action', 'success')}>
          {t('__screen__.action')}
        </button>
      </UpdateOnly>
    </div>
  )
}
