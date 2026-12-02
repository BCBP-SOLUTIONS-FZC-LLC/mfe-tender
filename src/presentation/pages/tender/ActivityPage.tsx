import { useMemo, useState } from 'react'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { Badge, EmptyState, PageHeader, formatWhen } from '../../components/ui'
import { listActivity } from '../../../application/use-cases/tender'
import { useReadFixture } from '../../features/tender/useTenderData'
import { APP_ID } from '../../../shared/constants/app'
import { useTenderRepository } from '../../features/tender/services'
import { card } from '../../components/styles'

const FILTERS = ['All', 'Human', 'Automation', 'Uploads', 'Decisions', 'Approvals', 'AI Generation'] as const

export default function ActivityPage() {
  const tenderRepository = useTenderRepository()
  useRouteTemplate('/t/:slug/tenders/:tenderId/activity')
  const t = useT(APP_ID)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')

  function filterLabel(item: (typeof FILTERS)[number]): string {
    switch (item) {
      case 'All':
        return t('activity.filterAll')
      case 'Human':
        return t('activity.filterHuman')
      case 'Automation':
        return t('activity.filterAutomation')
      case 'Uploads':
        return t('activity.filterUploads')
      case 'Decisions':
        return t('activity.filterDecisions')
      case 'Approvals':
        return t('activity.filterApprovals')
      case 'AI Generation':
        return t('activity.filterAiGeneration')
    }
  }

  const activity = useReadFixture(() => listActivity(tenderRepository))
  const rows = useMemo(() => {
    return (activity ?? []).filter((item) => {
      if (filter === 'All') return true
      if (filter === 'Human') return item.source === 'human'
      if (filter === 'Automation') return item.source === 'automation'
      if (filter === 'Uploads') return item.kind === 'Upload'
      if (filter === 'Decisions') return item.kind === 'Decisions'
      if (filter === 'Approvals') return item.kind === 'Approvals'
      if (filter === 'AI Generation') return item.kind === 'AI Generation'
      return true
    })
  }, [activity, filter])

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('activity.title')}
        subtitle={t('activity.subtitle')}
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium ${
              filter === item
                ? 'bg-aura-primary-soft text-[color:var(--aura-primary-on-soft)]'
                : 'bg-aura-hover text-aura-muted hover:text-aura-text'
            }`}
          >
            {filterLabel(item)}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState message={t('activity.emptyMessage')} title={t('activity.emptyTitle')} />
      ) : (
        <ol className="m-0 space-y-3 p-0 list-none">
          {rows.map((item) => (
            <li
              key={item.id}
              className={`${card} px-4 py-3`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <time className="text-xs font-medium text-aura-muted">
                    {formatWhen(item.at)}
                  </time>
                  <Badge tone={item.source === 'automation' ? 'blue' : 'neutral'}>
                    {item.actor}
                  </Badge>
                  <Badge>{item.kind}</Badge>
                </div>
              </div>
              <p className="mt-2 m-0 text-sm font-medium text-aura-text">{item.summary}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
