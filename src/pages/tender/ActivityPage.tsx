import { useMemo, useState } from 'react'
import { Badge, EmptyState, PageHeader, formatWhen } from '../../components/tender/ui'
import { MOCK_ACTIVITY } from '../../mocks/tenders'

const FILTERS = ['All', 'Human', 'Automation', 'Uploads', 'Decisions', 'Approvals', 'AI Generation'] as const

export default function ActivityPage() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')

  const rows = useMemo(() => {
    return MOCK_ACTIVITY.filter((item) => {
      if (filter === 'All') return true
      if (filter === 'Human') return item.source === 'human'
      if (filter === 'Automation') return item.source === 'automation'
      if (filter === 'Uploads') return item.kind === 'Upload'
      if (filter === 'Decisions') return item.kind === 'Decisions'
      if (filter === 'Approvals') return item.kind === 'Approvals'
      if (filter === 'AI Generation') return item.kind === 'AI Generation'
      return true
    })
  }, [filter])

  return (
    <div className="space-y-4">
      <PageHeader
        title="Activity"
        subtitle="Unified audit feed of human and automation actions."
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium ${
              filter === item
                ? 'bg-aura-primary-soft text-aura-primary'
                : 'bg-aura-hover text-aura-muted hover:text-aura-text'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState message="No activity for this filter." title="No activity" />
      ) : (
        <ol className="m-0 space-y-3 p-0 list-none">
          {rows.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-aura-border bg-aura-surface px-4 py-3"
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
