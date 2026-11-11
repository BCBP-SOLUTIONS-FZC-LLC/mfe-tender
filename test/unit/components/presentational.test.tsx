// The shared tender controls in presentation/components/ui.tsx, rendered in each variant the pages
// can ask for, plus the date helpers' edge cases.
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ClarificationCard,
  DeadlineCountdown,
  EmptyState,
  EvidenceGradeBadge,
  GapCard,
  Panel,
  PageHeader,
  PermissionState,
  ProgressBar,
  StageIndicator,
  StageProgressGraph,
  deadlineCountdown,
  deadlineRiskClass,
  relativeTime,
} from '../../../src/presentation/components/ui'
import { BrandLogo } from '../../../src/presentation/components/BrandLogo'
import { IconCalendar, IconGlobe, IconThemeMode, IconUser } from '../../../src/presentation/components/NavIcons'

const NOW = new Date(2026, 9, 20, 12, 0, 0)
const at = (ms: number) => new Date(NOW.getTime() + ms).toISOString()
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

afterEach(() => {
  vi.useRealTimers()
})

describe('page chrome', () => {
  it('shows a subtitle under the page title', () => {
    render(<PageHeader title="Tenders" subtitle="Every tender you can see" />)
    expect(screen.getByText('Every tender you can see')).toBeInTheDocument()
  })

  it('renders panel actions without a title', () => {
    render(
      <Panel actions={<button type="button">Export</button>}>
        <p>body</p>
      </Panel>,
    )
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('renders a bare header and a bare panel', () => {
    const { container } = render(
      <>
        <PageHeader title="Bare" />
        <Panel>
          <p>only body</p>
        </Panel>
      </>,
    )
    expect(screen.getByRole('heading', { name: 'Bare' })).toBeInTheDocument()
    expect(container.querySelectorAll('p')).toHaveLength(1)
  })
})

describe('states', () => {
  it('offers the empty-state action', () => {
    render(<EmptyState title="Nothing here" message="No rows" action={<button type="button">Add</button>} />)
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
  })

  it('explains a permission denial, with the default or a given message', () => {
    const { unmount } = render(<PermissionState />)
    expect(screen.getByText(/Access restricted/i)).toBeInTheDocument()
    unmount()
    render(<PermissionState message="Ask the tender director." />)
    expect(screen.getByText('Ask the tender director.')).toBeInTheDocument()
  })
})

describe('progress and badges', () => {
  it('clamps the bar and colours each tone', () => {
    const { container } = render(
      <>
        <ProgressBar value={150} tone="success" />
        <ProgressBar value={-5} tone="warning" />
        <ProgressBar value={40} tone="danger" />
      </>,
    )
    const bars = [...container.querySelectorAll<HTMLElement>('[style]')]
    expect(bars.map((b) => b.style.width)).toEqual(['100%', '0%', '40%'])
    expect(bars.map((b) => b.className)).toEqual([
      expect.stringContaining('bg-emerald-500'),
      expect.stringContaining('bg-amber-400'),
      expect.stringContaining('bg-red-500'),
    ])
  })

  it('names every evidence grade', () => {
    render(
      <>
        {['A', 'B', 'C', 'D'].map((grade) => (
          <EvidenceGradeBadge key={grade} grade={grade} />
        ))}
      </>,
    )
    for (const grade of ['A', 'B', 'C', 'D']) expect(screen.getByText(new RegExp(`\\b${grade}\\b`))).toBeInTheDocument()
  })

  it('shows each stage state', () => {
    render(
      <>
        <StageIndicator name="Qualification" state="Complete" progress={100} />
        <StageIndicator name="Pricing" state="Paused" progress={30} />
        <StageIndicator name="Drafting" state="Active" progress={55} />
      </>,
    )
    expect(screen.getByText('Complete')).toBeInTheDocument()
    expect(screen.getByText('Paused')).toBeInTheDocument()
    expect(screen.getByText('55%')).toBeInTheDocument()
  })

  it('draws paused, complete and active stages in the progress graph', () => {
    render(
      <StageProgressGraph
        stages={[
          { name: 'Paused stage', progress: 0, state: 'Paused' },
          { name: 'Done stage', progress: 100, state: 'Complete' },
          { name: 'Live stage', progress: 50, state: 'Active' },
        ]}
      />,
    )
    expect(screen.getByTitle(/Paused stage/).className).toContain('bg-amber-400')
    expect(screen.getByTitle(/Done stage/).className).toContain('bg-emerald-500')
    expect(screen.getByTitle(/Paused stage/).style.height).toBe('4%')
  })
})

describe('summary cards', () => {
  it('fall back to the total when no open or pending count is given', () => {
    render(
      <>
        <GapCard count={5} />
        <ClarificationCard count={3} />
      </>,
    )
    expect(screen.getByText(/5 open/i)).toBeInTheDocument()
    expect(screen.getAllByText(/5 total/i).length).toBe(1)
    expect(screen.getByText(/3 pending/i)).toBeInTheDocument()
  })
})

describe('deadlines', () => {
  it('shows the full countdown, overdue or not', () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    const { unmount } = render(<DeadlineCountdown iso={at(3 * DAY + 2 * HOUR)} />)
    expect(screen.getByText(/3d 2h remaining/)).not.toHaveClass('text-red-600')
    unmount()
    render(<DeadlineCountdown iso={at(-2 * DAY)} />)
    expect(screen.getByText(/2d overdue/)).toHaveClass('text-red-600')
  })

  it('colours a compact countdown by risk', () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    render(<DeadlineCountdown iso={at(-DAY)} compact />)
    expect(screen.getByText(/overdue/i)).toHaveClass('text-red-600')
  })

  it('counts hours and today', () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    expect(deadlineCountdown(at(5 * HOUR))).toMatch(/5h remaining/)
    expect(deadlineCountdown(at(10 * MIN))).toMatch(/Due today/)
  })

  it('rates the risk of a deadline', () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    expect(deadlineRiskClass('bad')).toBe('text-aura-text')
    expect(deadlineRiskClass(at(-HOUR))).toBe('text-red-600 dark:text-red-400')
    expect(deadlineRiskClass(at(2 * DAY))).toBe('text-amber-700')
    expect(deadlineRiskClass(at(30 * DAY))).toBe('text-aura-text')
  })
})

describe('relativeTime', () => {
  it('says how long ago, from just now to days', () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    expect(relativeTime('bad')).toBe('bad')
    expect(relativeTime(at(-10_000))).toMatch(/just now/i)
    expect(relativeTime(at(-5 * MIN))).toBe('5m ago')
    expect(relativeTime(at(-3 * HOUR))).toBe('3h ago')
    expect(relativeTime(at(-23 * HOUR))).toBe('23h ago')
    // A day ago is "Yesterday" (24–35h rounds to one day); from 36h it is counted in days.
    expect(relativeTime(at(-30 * HOUR))).toBe('Yesterday')
    expect(relativeTime(at(-40 * HOUR))).toBe('2d ago')
    expect(relativeTime(at(-5 * DAY))).toBe('5d ago')
  })
})

describe('brand and icons', () => {
  it('shows the cube mark by default and the white wordmark on dark', () => {
    const { unmount } = render(<BrandLogo />)
    expect(screen.getByRole('img', { name: 'Beyond Code' })).toHaveAttribute('width', '52')
    unmount()
    render(<BrandLogo variant="main" theme="dark" />)
    expect(screen.getByRole('img', { name: 'BCBP Solutions' }).getAttribute('src')).toMatch(/white/)
  })

  it('renders the menu icons with their default size', () => {
    const { container } = render(
      <>
        <IconUser />
        <IconGlobe />
        <IconThemeMode />
        <IconCalendar />
      </>,
    )
    const svgs = container.querySelectorAll('svg')
    expect(svgs).toHaveLength(4)
    for (const svg of svgs) expect(svg).toHaveAttribute('class', 'h-5 w-5')
  })
})
