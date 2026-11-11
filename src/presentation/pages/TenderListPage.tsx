import { useCallback, useMemo, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { formatNumber } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { useRouteTemplate, useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import {
  IconChevronDown,
  IconChevronRight,
  IconClose,
  IconFilter,
} from '../components/NavIcons'
import {
  Badge,
  EmptyState,
  LoadFailed,
  PageHeader,
  PrimaryButton,
  ProgressBar,
  RestrictionBadge,
  SecondaryButton,
  deadlineRiskClass,
  formatDate,
  relativeTime,
} from '../components/ui'
import { APP_ID } from '../../shared/constants/app'
import { calendarDate } from '../../shared/utilities/dates'
import { useDismiss } from '../../shared/hooks/useDismiss'
import type { AppShellOutletContext } from '../../app/layouts/appShellContext'
import { UpdateOnly } from '../features/tender/useTenderAccess'
import { useTenderList } from '../features/tender/useTenderData'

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
          className="w-full cursor-pointer appearance-none rounded-md border border-gray-200 bg-white py-2.5 ps-3 pe-9 text-sm text-gray-900 outline-none focus:border-aura-secondary/50 focus:ring-2 focus:ring-aura-secondary/15 dark:border-aura-border dark:bg-aura-input dark:text-aura-text"
        >
          {options.map(([val, text]) => (
            <option key={val} value={val}>
              {text}
            </option>
          ))}
        </select>
        <IconChevronDown
          className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
          aria-hidden
        />
      </div>
    </label>
  )
}

export default function TenderListPage() {
  useRouteTemplate('/t/:slug/tenders')
  const t = useT(APP_ID)
  const { search } = useOutletContext<AppShellOutletContext>()
  const [localSearch, setLocalSearch] = useState(search)
  const [seenSearch, setSeenSearch] = useState(search)
  if (search !== seenSearch) {
    setSeenSearch(search)
    setLocalSearch(search)
  }
  const [filters, setFilters] = useState<TenderFilters>(defaultFilters)
  const [filtersDrawerOpen, setFiltersDrawerOpen] = useState(false)
  const [savedView, setSavedView] = useState(SAVED_VIEWS[0]!)
  const [selected, setSelected] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [uploadNote, setUploadNote] = useState<string | null>(null)
  const pageSize = 5

  const [now] = useState(() => Date.now())
  const { tenders, loading, failed, error: loadError, reload } = useTenderList()

  const filtersPanel = useRef<HTMLElement>(null)
  const closeFilters = useCallback(() => setFiltersDrawerOpen(false), [])
  useDismiss(filtersDrawerOpen, closeFilters, { panelRef: filtersPanel, trigger: '[data-filters-trigger]' })

  const activeFilterCount = countActiveFilters(filters)

  const rows = useMemo(() => {
    const q = localSearch.trim().toLowerCase()
    return tenders.filter((tender) => {
      if (savedView === 'Restricted only' && !tender.restricted) return false
      if (savedView === 'My assignments' && tender.assignedTo === 'Unassigned') return false
      if (savedView === 'Deadline < 14d') {
        const days = (calendarDate(tender.submissionDeadline).getTime() - now) / 86_400_000
        if (days < 0 || days > 14) return false
      }
      if (filters.state !== 'all' && tender.lifecycleState !== filters.state) return false
      if (filters.stage !== 'all' && tender.stageName !== filters.stage) return false
      if (filters.client !== 'all' && tender.client !== filters.client) return false
      if (filters.department !== 'all' && tender.ownerDepartment !== filters.department) return false
      if (filters.assignment !== 'all' && tender.assignedTo !== filters.assignment) return false
      if (filters.restriction === 'restricted' && !tender.restricted) return false
      if (filters.restriction === 'open' && tender.restricted) return false
      if (filters.deadline === '7d') {
        const days = (calendarDate(tender.submissionDeadline).getTime() - now) / 86_400_000
        if (days < 0 || days > 7) return false
      }
      if (!q) return true
      return (
        tender.title.toLowerCase().includes(q) ||
        tender.reference.toLowerCase().includes(q) ||
        tender.client.toLowerCase().includes(q)
      )
    })
  }, [tenders, localSearch, filters, savedView, now])

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const pageRows = rows.slice((page - 1) * pageSize, page * pageSize)

  const clients = [...new Set(tenders.map((tender) => tender.client))]
  const departments = [...new Set(tenders.map((tender) => tender.ownerDepartment))]
  const assignees = [...new Set(tenders.map((tender) => tender.assignedTo))]
  const states = [...new Set(tenders.map((tender) => tender.lifecycleState))]
  const stages = [...new Set(tenders.map((tender) => tender.stageName))]

  function savedViewLabel(view: string): string {
    switch (view) {
      case 'All tenders':
        return t('list.viewAll')
      case 'My assignments':
        return t('list.viewMine')
      case 'Restricted only':
        return t('list.viewRestricted')
      case 'Deadline < 14d':
        return t('list.viewDeadline')
      default:
        return view
    }
  }

  function toggleSelected(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <div>
      <PageHeader
        title={t('list.title')}
        section={t('list.section')}
        subtitle={t('list.subtitle')}
        actions={
          <>
            <button
              type="button"
              onClick={() => setFiltersDrawerOpen(true)}
              data-filters-trigger
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-aura-border bg-aura-surface px-3 py-2.5 text-sm font-medium text-aura-text hover:bg-aura-hover"
              aria-expanded={filtersDrawerOpen}
            >
              <IconFilter className="h-4 w-4 text-aura-secondary" />
              {t('list.filters')}
              {activeFilterCount > 0 ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-aura-secondary px-1 text-[0.65rem] font-bold text-white">
                  {formatNumber(activeFilterCount)}
                </span>
              ) : null}
            </button>
            <UpdateOnly>
              <PrimaryButton onClick={() => setUploadNote(t('list.uploadReady'))}>
                {t('list.uploadEnquiry')}
              </PrimaryButton>
            </UpdateOnly>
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
          placeholder={t('list.searchPlaceholder')}
          className="min-w-[16rem] flex-1 rounded-full border border-aura-border bg-aura-canvas px-4 py-2.5 text-sm outline-none focus:border-aura-primary/40"
          aria-label={t('list.searchLabel')}
        />
        <select
          value={savedView}
          onChange={(e) => {
            setSavedView(e.target.value)
            setPage(1)
          }}
          className="rounded-lg border border-aura-border bg-aura-surface px-3 py-2.5 text-sm"
          aria-label={t('list.savedView')}
        >
          {SAVED_VIEWS.map((view) => (
            <option key={view} value={view}>
              {savedViewLabel(view)}
            </option>
          ))}
        </select>
        <UpdateOnly>
          <SecondaryButton
            disabled={selected.length === 0}
            onClick={() => setUploadNote(t('list.bulkOpened', { count: selected.length }))}
          >
            {t('list.bulkAssignment')}
          </SecondaryButton>
        </UpdateOnly>
      </div>

      <div className="overflow-hidden rounded-xl border border-aura-border bg-aura-surface">
        {loading ? (
          <div className="p-4">
            <EmptyState message={t('list.loading')} />
          </div>
        ) : failed ? (
          <div className="p-4">
            <LoadFailed message={t('load.tendersFailed')} error={loadError} onRetry={reload} />
          </div>
        ) : pageRows.length === 0 ? (
          <div className="p-4">
            <EmptyState message={t('list.empty')} />
          </div>
        ) : (
          <ul className="m-0 list-none divide-y divide-aura-border p-0">
            {pageRows.map((tender) => (
              <li key={tender.id} className="px-4 py-3 hover:bg-aura-hover/40">
                <div className="flex flex-wrap items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(tender.id)}
                    onChange={() => toggleSelected(tender.id)}
                    aria-label={t('list.selectTender', { reference: tender.reference })}
                    className="mt-1"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/tenders/${tender.id}`}
                        className="font-mono text-sm font-semibold text-[color:var(--aura-primary-ink)] no-underline hover:underline"
                      >
                        {tender.reference.replace('TENDER-2026-00', 'T-')}
                      </Link>
                      <span className="text-sm font-medium text-aura-text">{tender.title}</span>
                      <RestrictionBadge restricted={tender.restricted} />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-aura-muted">
                      <span>{tender.client}</span>
                      <span>{tender.ownerDepartment}</span>
                      <span>{tender.stageName}</span>
                      <span className={deadlineRiskClass(tender.submissionDeadline)}>
                        {formatDate(tender.submissionDeadline)}
                      </span>
                      <span>{relativeTime(tender.lastActivity)}</span>
                    </div>
                    <div className="mt-2 max-w-xs">
                      <ProgressBar value={tender.stageProgress} />
                      <p className="mt-1 text-[11px] text-aura-muted">
                        {t('list.stageProgress', { percent: tender.stageProgress })}
                      </p>
                    </div>
                  </div>
                  <Badge tone="blue">{tender.lifecycleState}</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-between border-t border-aura-border px-4 py-3 text-sm">
          <span className="text-aura-muted">
            {t('list.pagination', { count: rows.length, page, pageCount })}
          </span>
          <div className="flex items-center gap-1">
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-sm ${
                  page === n
                    ? 'bg-aura-primary-soft font-semibold text-[color:var(--aura-primary-on-soft)]'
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
            aria-label={t('list.closeFilters')}
            onClick={() => setFiltersDrawerOpen(false)}
          />
          <aside
            ref={filtersPanel}
            className="fixed inset-y-0 end-0 z-50 flex w-[min(100%,20rem)] flex-col border-s border-gray-200 bg-white shadow-[0_8px_30px_rgba(0,0,0,0.08)] dark:border-aura-border dark:bg-aura-surface"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tender-filters-title"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-aura-border">
              <h2 id="tender-filters-title" className="text-lg font-bold tracking-tight text-aura-text">
                {t('list.filters')}
              </h2>
              <button
                type="button"
                onClick={() => setFiltersDrawerOpen(false)}
                className="-me-1 rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
                aria-label={t('list.closeFiltersPanel')}
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <FilterSelect
                label={t('list.filterState')}
                value={filters.state}
                onChange={(state) => setFilters((f) => ({ ...f, state }))}
                options={[['all', t('list.optionAll')], ...states.map((s): [string, string] => [s, s])]}
              />
              <FilterSelect
                label={t('list.filterStage')}
                value={filters.stage}
                onChange={(stage) => setFilters((f) => ({ ...f, stage }))}
                options={[['all', t('list.optionAll')], ...stages.map((s): [string, string] => [s, s])]}
              />
              <FilterSelect
                label={t('list.filterClient')}
                value={filters.client}
                onChange={(client) => setFilters((f) => ({ ...f, client }))}
                options={[['all', t('list.optionAll')], ...clients.map((c): [string, string] => [c, c])]}
              />
              <FilterSelect
                label={t('list.filterDepartment')}
                value={filters.department}
                onChange={(department) => setFilters((f) => ({ ...f, department }))}
                options={[
                  ['all', t('list.optionAll')],
                  ...departments.map((d): [string, string] => [d, d]),
                ]}
              />
              <FilterSelect
                label={t('list.filterOwner')}
                value={filters.assignment}
                onChange={(assignment) => setFilters((f) => ({ ...f, assignment }))}
                options={[['all', t('list.optionAll')], ...assignees.map((a): [string, string] => [a, a])]}
              />
              <FilterSelect
                label={t('list.filterRestriction')}
                value={filters.restriction}
                onChange={(restriction) => setFilters((f) => ({ ...f, restriction }))}
                options={[
                  ['all', t('list.optionAll')],
                  ['open', t('list.optionOpen')],
                  ['restricted', t('list.optionRestricted')],
                ]}
              />
              <FilterSelect
                label={t('list.filterDeadline')}
                value={filters.deadline}
                onChange={(deadline) => setFilters((f) => ({ ...f, deadline }))}
                options={[
                  ['all', t('list.optionAny')],
                  ['7d', t('list.optionNext7Days')],
                ]}
              />
            </div>
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setFilters(defaultFilters)}
                className="cursor-pointer rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium"
              >
                {t('list.clear')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFiltersDrawerOpen(false)
                  setPage(1)
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-aura-secondary px-4 py-2.5 text-sm font-semibold text-white"
              >
                {t('list.apply')}
                <IconChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </aside>
        </>
      ) : null}
    </div>
  )
}
