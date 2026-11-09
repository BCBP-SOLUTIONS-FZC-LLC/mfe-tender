import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import {
  IconChevronDown,
  IconChevronRight,
  IconClose,
  IconFilter,
} from '../components/NavIcons'
import {
  Badge,
  EmptyState,
  PageHeader,
  PrimaryButton,
  ProgressBar,
  RestrictionBadge,
  SecondaryButton,
  deadlineRiskClass,
  formatDate,
  relativeTime,
} from '../components/tender/ui'
import type { AppShellOutletContext } from '../layouts/appShellContext'
import { MOCK_TENDERS } from '../mocks/tenders'

type TenderFilters = {
  state: string
  stage: string
  client: string
  department: string
  assignment: string
  restriction: string
  deadline: string
}

const defaultFilters: TenderFilters = {
  state: 'all',
  stage: 'all',
  client: 'all',
  department: 'all',
  assignment: 'all',
  restriction: 'all',
  deadline: 'all',
}

const SAVED_VIEWS = ['All tenders', 'My assignments', 'Restricted only', 'Deadline < 14d']

function countActiveFilters(filters: TenderFilters): number {
  return Object.values(filters).filter((v) => v !== 'all').length
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: [string, string][]
}) {
  return (
    <label className="block w-full">
      <span className="mb-1.5 block text-sm font-medium text-aura-text">{label}</span>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full cursor-pointer appearance-none rounded-md border border-gray-200 bg-white py-2.5 pl-3 pr-9 text-sm text-gray-900 outline-none focus:border-aura-secondary/50 focus:ring-2 focus:ring-aura-secondary/15 dark:border-aura-border dark:bg-aura-input dark:text-aura-text"
        >
          {options.map(([val, text]) => (
            <option key={val} value={val}>
              {text}
            </option>
          ))}
        </select>
        <IconChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
          aria-hidden
        />
      </div>
    </label>
  )
}

export default function TenderListPage() {
  const { slug = 'demo' } = useParams()
  const { search } = useOutletContext<AppShellOutletContext>()
  const [localSearch, setLocalSearch] = useState(search)
  const [filters, setFilters] = useState<TenderFilters>(defaultFilters)
  const [filtersDrawerOpen, setFiltersDrawerOpen] = useState(false)
  const [savedView, setSavedView] = useState(SAVED_VIEWS[0]!)
  const [selected, setSelected] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [uploadNote, setUploadNote] = useState<string | null>(null)
  const pageSize = 5

  useEffect(() => {
    setLocalSearch(search)
  }, [search])

  useEffect(() => {
    if (!filtersDrawerOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersDrawerOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [filtersDrawerOpen])

  const activeFilterCount = countActiveFilters(filters)

  const rows = useMemo(() => {
    const q = localSearch.trim().toLowerCase()
    return MOCK_TENDERS.filter((t) => {
      if (savedView === 'Restricted only' && !t.restricted) return false
      if (savedView === 'My assignments' && t.assignedTo === 'Unassigned') return false
      if (savedView === 'Deadline < 14d') {
        const days = (new Date(t.submissionDeadline).getTime() - Date.now()) / 86_400_000
        if (days < 0 || days > 14) return false
      }
      if (filters.state !== 'all' && t.lifecycleState !== filters.state) return false
      if (filters.stage !== 'all' && t.stageName !== filters.stage) return false
      if (filters.client !== 'all' && t.client !== filters.client) return false
      if (filters.department !== 'all' && t.ownerDepartment !== filters.department) return false
      if (filters.assignment !== 'all' && t.assignedTo !== filters.assignment) return false
      if (filters.restriction === 'restricted' && !t.restricted) return false
      if (filters.restriction === 'open' && t.restricted) return false
      if (filters.deadline === '7d') {
        const days = (new Date(t.submissionDeadline).getTime() - Date.now()) / 86_400_000
        if (days < 0 || days > 7) return false
      }
      if (!q) return true
      return (
        t.title.toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q) ||
        t.client.toLowerCase().includes(q)
      )
    })
  }, [localSearch, filters, savedView])

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize)

  const clients = [...new Set(MOCK_TENDERS.map((t) => t.client))]
  const departments = [...new Set(MOCK_TENDERS.map((t) => t.ownerDepartment))]
  const assignees = [...new Set(MOCK_TENDERS.map((t) => t.assignedTo))]
  const states = [...new Set(MOCK_TENDERS.map((t) => t.lifecycleState))]
  const stages = [...new Set(MOCK_TENDERS.map((t) => t.stageName))]

  function toggleSelected(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <div>
      <PageHeader
        title="Tenders"
        section="All tenders"
        subtitle="Discovery, filters, saved views and bulk assignment."
        actions={
          <>
            <button
              type="button"
              onClick={() => setFiltersDrawerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-aura-border bg-aura-surface px-3 py-2.5 text-sm font-medium text-aura-text hover:bg-aura-hover"
              aria-expanded={filtersDrawerOpen}
            >
              <IconFilter className="h-4 w-4 text-aura-secondary" />
              Filters
              {activeFilterCount > 0 ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-aura-secondary px-1 text-[0.65rem] font-bold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            <PrimaryButton onClick={() => setUploadNote('Enquiry upload dialog ready (mock).')}>
              + Upload Enquiry
            </PrimaryButton>
          </>
        }
      />

      {uploadNote ? (
        <p className="mb-4 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          {uploadNote}
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={localSearch}
          onChange={(e) => {
            setLocalSearch(e.target.value)
            setPage(1)
          }}
          placeholder="Smart search reference, title, client…"
          className="min-w-[16rem] flex-1 rounded-full border border-aura-border bg-aura-canvas px-4 py-2.5 text-sm outline-none focus:border-aura-primary/40"
          aria-label="Smart search"
        />
        <select
          value={savedView}
          onChange={(e) => {
            setSavedView(e.target.value)
            setPage(1)
          }}
          className="rounded-lg border border-aura-border bg-aura-surface px-3 py-2.5 text-sm"
          aria-label="Saved view"
        >
          {SAVED_VIEWS.map((view) => (
            <option key={view} value={view}>
              {view}
            </option>
          ))}
        </select>
        <SecondaryButton
          disabled={selected.length === 0}
          onClick={() => setUploadNote(`Bulk assignment opened for ${selected.length} tenders (mock).`)}
        >
          Bulk assignment
        </SecondaryButton>
      </div>

      <div className="overflow-hidden rounded-xl border border-aura-border bg-aura-surface">
        {pageRows.length === 0 ? (
          <div className="p-4">
            <EmptyState message="No tenders match the current filters." />
          </div>
        ) : (
          <ul className="m-0 list-none divide-y divide-aura-border p-0">
            {pageRows.map((t) => (
              <li key={t.id} className="px-4 py-3 hover:bg-aura-hover/40">
                <div className="flex flex-wrap items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(t.id)}
                    onChange={() => toggleSelected(t.id)}
                    aria-label={`Select ${t.reference}`}
                    className="mt-1"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/t/${slug}/tenders/${t.id}`}
                        className="font-mono text-sm font-semibold text-aura-primary no-underline hover:underline"
                      >
                        {t.reference.replace('TENDER-2026-00', 'T-')}
                      </Link>
                      <span className="text-sm font-medium text-aura-text">{t.title}</span>
                      <RestrictionBadge restricted={t.restricted} />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-aura-muted">
                      <span>{t.client}</span>
                      <span>{t.ownerDepartment}</span>
                      <span>{t.stageName}</span>
                      <span className={deadlineRiskClass(t.submissionDeadline)}>
                        {formatDate(t.submissionDeadline)}
                      </span>
                      <span>{relativeTime(t.lastActivity)}</span>
                    </div>
                    <div className="mt-2 max-w-xs">
                      <ProgressBar value={t.stageProgress} />
                      <p className="mt-1 text-[11px] text-aura-muted">{t.stageProgress}% stage progress</p>
                    </div>
                  </div>
                  <Badge tone="blue">{t.lifecycleState}</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-between border-t border-aura-border px-4 py-3 text-sm">
          <span className="text-aura-muted">
            {rows.length} tenders · page {page} of {pageCount}
          </span>
          <div className="flex items-center gap-1">
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-sm ${
                  page === n
                    ? 'bg-aura-primary-soft font-semibold text-aura-primary'
                    : 'text-aura-muted hover:bg-aura-hover'
                }`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              disabled={page >= pageCount}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              className="cursor-pointer rounded-md px-2 py-1 text-aura-muted hover:bg-aura-hover disabled:opacity-40"
            >
              &gt;
            </button>
          </div>
        </div>
      </div>

      {filtersDrawerOpen ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default bg-black/30"
            aria-label="Close filters"
            onClick={() => setFiltersDrawerOpen(false)}
          />
          <aside
            className="fixed inset-y-0 right-0 z-50 flex w-[min(100%,20rem)] flex-col border-l border-gray-200 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.08)] dark:border-aura-border dark:bg-aura-surface"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tender-filters-title"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-aura-border">
              <h2 id="tender-filters-title" className="text-lg font-bold tracking-tight text-aura-text">
                Filters
              </h2>
              <button
                type="button"
                onClick={() => setFiltersDrawerOpen(false)}
                className="-mr-1 rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
                aria-label="Close filters panel"
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <FilterSelect
                label="State"
                value={filters.state}
                onChange={(state) => setFilters((f) => ({ ...f, state }))}
                options={[['all', 'All'], ...states.map((s): [string, string] => [s, s])]}
              />
              <FilterSelect
                label="Stage"
                value={filters.stage}
                onChange={(stage) => setFilters((f) => ({ ...f, stage }))}
                options={[['all', 'All'], ...stages.map((s): [string, string] => [s, s])]}
              />
              <FilterSelect
                label="Client"
                value={filters.client}
                onChange={(client) => setFilters((f) => ({ ...f, client }))}
                options={[['all', 'All'], ...clients.map((c): [string, string] => [c, c])]}
              />
              <FilterSelect
                label="Department"
                value={filters.department}
                onChange={(department) => setFilters((f) => ({ ...f, department }))}
                options={[['all', 'All'], ...departments.map((d): [string, string] => [d, d])]}
              />
              <FilterSelect
                label="Owner"
                value={filters.assignment}
                onChange={(assignment) => setFilters((f) => ({ ...f, assignment }))}
                options={[['all', 'All'], ...assignees.map((a): [string, string] => [a, a])]}
              />
              <FilterSelect
                label="Restriction"
                value={filters.restriction}
                onChange={(restriction) => setFilters((f) => ({ ...f, restriction }))}
                options={[
                  ['all', 'All'],
                  ['open', 'Open'],
                  ['restricted', 'Restricted'],
                ]}
              />
              <FilterSelect
                label="Deadline"
                value={filters.deadline}
                onChange={(deadline) => setFilters((f) => ({ ...f, deadline }))}
                options={[
                  ['all', 'Any'],
                  ['7d', 'Next 7 days'],
                ]}
              />
            </div>
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setFilters(defaultFilters)}
                className="cursor-pointer rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  setFiltersDrawerOpen(false)
                  setPage(1)
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-aura-secondary px-4 py-2.5 text-sm font-semibold text-white"
              >
                Apply
                <IconChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </aside>
        </>
      ) : null}
    </div>
  )
}
