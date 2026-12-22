import type { ReactNode } from 'react'
import { formatDate as formatLocaleDate, formatNumber, problemMessage, t } from '@bcbp-solutions-fzc-llc/frontend-sdk/i18n'
import { isProblemError, type ApiError } from '@bcbp-solutions-fzc-llc/frontend-sdk/problem'
import { APP_ID } from '../../shared/constants/app'
import { btnOutline, btnPrimary, card, cardBody, cardHeader, cardTitle, input, th } from './styles'
import { calendarDate } from '../../shared/utilities/dates'
import type { EvidenceStatus, LifecycleStep } from '../../domain/entities/tender'

export function PageHeader({
  title,
  section,
  subtitle,
  actions,
}: {
  title: string
  /** Selected submenu — rendered smaller than the main title, with a smaller › */
  section?: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="m-0 flex flex-wrap items-baseline text-xl font-semibold text-aura-text">
          <span>{title}</span>
          {section ? (
            <>
              <span className="mx-1.5 text-xs font-normal text-aura-muted" aria-hidden>
                &gt;
              </span>
              <span className="text-sm font-medium text-aura-muted">{section}</span>
            </>
          ) : null}
        </h1>
        {subtitle ? <p className="mt-1 text-sm text-aura-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function Panel({
  title,
  children,
  actions,
  className = '',
}: {
  title?: string
  children: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <section className={`${card} ${className}`}>
      {title || actions ? (
        <div className={cardHeader}>
          {title ? <h2 className={cardTitle}>{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      <div className={cardBody}>{children}</div>
    </section>
  )
}

export function MetricTile({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: ReactNode
  hint?: string
  tone?: 'default' | 'danger' | 'warning' | 'success'
}) {
  const valueTone =
    tone === 'danger'
      ? 'text-red-600 dark:text-red-400'
      : tone === 'warning'
        ? 'text-amber-700 dark:text-amber-400'
        : tone === 'success'
          ? 'text-emerald-700 dark:text-emerald-400'
          : 'text-aura-text'
  return (
    <div className={`${card} px-4 py-3`}>
      <p className="m-0 text-[0.65rem] font-semibold uppercase tracking-wide text-aura-muted">
        {label}
      </p>
      <p className={`m-0 mt-1 text-xl font-semibold ${valueTone}`}>{value}</p>
      {hint ? <p className="m-0 mt-1 text-xs text-aura-muted">{hint}</p> : null}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'pink' | 'green' | 'amber' | 'red' | 'blue'
}) {
  const tones = {
    neutral: 'border-aura-border bg-aura-hover text-aura-muted',
    pink: 'border-pink-200 bg-pink-50 text-pink-700',
    green: 'border-green-200 bg-green-50 text-green-800',
    amber: 'border-amber-200 bg-amber-50 text-amber-900',
    red: 'border-red-200 bg-red-50 text-red-700',
    blue: 'border-sky-200 bg-sky-50 text-sky-800',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

export function PrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={btnPrimary}
    >
      {children}
    </button>
  )
}

/** Add citation, Ask AI, Replace, Export: the shell's accent fill. */
export function AccentButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="cursor-pointer rounded-lg border border-[var(--shell-accent-bg,#3dac89)] bg-[var(--shell-accent-bg,#3dac89)] px-3.5 py-2 text-sm font-medium text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60">
      {children}
    </button>
  )
}

/** An edit or a request (Edit classification): the shell's info fill. */
export function InfoButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="cursor-pointer rounded-lg border border-[var(--shell-info-bg,#0caedd)] bg-[var(--shell-info-bg,#0caedd)] px-3.5 py-2 text-sm font-medium text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60">
      {children}
    </button>
  )
}

/** A destructive action (Reject): the shell's danger fill. */
export function DangerButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="cursor-pointer rounded-lg border border-[var(--shell-danger-bg,#f03773)] bg-[var(--shell-danger-bg,#f03773)] px-3.5 py-2 text-sm font-medium text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60">
      {children}
    </button>
  )
}

export function SecondaryButton({
  children,
  onClick,
  disabled,
  title,
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  /** Why the button is disabled, where that is the reason. */
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={btnOutline}
    >
      {children}
    </button>
  )
}

export function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="block text-xs">
      <span className="mb-1 block font-medium uppercase tracking-wide text-aura-muted">{label}</span>
      {children}
    </label>
  )
}

export function Select({
  value,
  onChange,
  children,
}: {
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={input}
    >
      {children}
    </select>
  )
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  label,
  min,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: 'text' | 'date'
  label?: string
  /** The earliest date a `date` input offers. */
  min?: string
}) {
  return (
    <input
      type={type}
      min={min}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={input}
    />
  )
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className={input}
    />
  )
}

export function DataTable({
  headers,
  children,
  minWidth = '48rem',
}: {
  headers: string[]
  children: ReactNode
  minWidth?: string
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-start text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-aura-border">
            {headers.map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function EmptyState({
  message,
  title = t(APP_ID, 'ui.emptyTitle'),
  action,
}: {
  message: string
  title?: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed border-aura-border px-6 py-10 text-center">
      <p className="m-0 text-sm font-medium text-aura-text">{title}</p>
      <p className="mt-1 text-sm text-aura-muted">{message}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}

export function PermissionState({
  message = t(APP_ID, 'ui.permissionMessage'),
}: {
  message?: string
}) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-6 py-8 text-center text-amber-950">
      <p className="m-0 text-sm font-medium">{t(APP_ID, 'ui.accessRestricted')}</p>
      <p className="mt-1 text-sm">{message}</p>
    </div>
  )
}

export function MessageBanner({
  children,
  tone = 'info',
}: {
  children: ReactNode
  tone?: 'info' | 'warning' | 'danger' | 'success'
}) {
  const tones = {
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-950',
    danger: 'border-red-200 bg-red-50 text-red-900',
    success: 'border-green-200 bg-green-50 text-green-900',
  }
  return (
    <p className={`rounded-md border px-3 py-2 text-xs ${tones[tone]}`}>{children}</p>
  )
}

export function ProgressBar({
  value,
  tone = 'brand',
}: {
  value: number
  tone?: 'brand' | 'success' | 'warning' | 'danger'
}) {
  const bar =
    tone === 'success'
      ? 'bg-emerald-500'
      : tone === 'warning'
        ? 'bg-amber-400'
        : tone === 'danger'
          ? 'bg-red-500'
          : 'bg-[linear-gradient(90deg,#ff4fa3,#8b5cf6)]'
  return (
    <div className="h-2 overflow-hidden rounded-full bg-aura-hover">
      <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

export function EvidenceBadge({ status }: { status: EvidenceStatus | string }) {
  if (status === 'Verified') return <Badge tone="green">{t(APP_ID, 'ui.evidenceVerified')}</Badge>
  if (status === 'AI Extracted') return <Badge tone="amber">{t(APP_ID, 'ui.evidenceAiExtracted')}</Badge>
  if (status === 'Missing') return <Badge tone="red">{t(APP_ID, 'ui.evidenceMissing')}</Badge>
  return <Badge tone="neutral">{t(APP_ID, 'ui.evidencePending')}</Badge>
}

export function EvidenceGradeBadge({ grade }: { grade: string }) {
  const tone =
    grade === 'A' ? 'green' : grade === 'B' ? 'blue' : grade === 'C' ? 'amber' : 'red'
  return <Badge tone={tone as 'green' | 'blue' | 'amber' | 'red'}>{t(APP_ID, 'ui.evidenceGrade', { grade })}</Badge>
}

export function FreshnessIndicator({ at }: { at: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-aura-muted">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
      {t(APP_ID, 'ui.updated', { time: relativeTime(at) })}
    </span>
  )
}

export function RestrictionBadge({ restricted }: { restricted: boolean }) {
  return restricted ? (
    <Badge tone="red">{t(APP_ID, 'ui.restricted')}</Badge>
  ) : (
    <Badge tone="green">{t(APP_ID, 'ui.open')}</Badge>
  )
}

export function StageIndicator({
  name,
  state,
  progress,
}: {
  name: string
  state: string
  progress: number
}) {
  return (
    <div className="min-w-[8rem]">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-aura-text">{name}</span>
        <Badge tone={state === 'Complete' ? 'green' : state === 'Paused' ? 'amber' : 'blue'}>
          {state}
        </Badge>
      </div>
      <ProgressBar value={progress} />
      <p className="mt-1 text-[10px] text-aura-muted">{formatNumber(progress)}%</p>
    </div>
  )
}

export function DeadlineCountdown({ iso, compact = false }: { iso: string; compact?: boolean }) {
  const label = deadlineCountdown(iso)
  const overdue = isOverdue(iso)
  if (compact) {
    return (
      <span className={`text-sm font-semibold ${overdue ? 'text-red-600 dark:text-red-400' : deadlineRiskClass(iso)}`}>
        {label}
      </span>
    )
  }
  return (
    <div>
      <p className={`m-0 text-lg font-semibold ${overdue ? 'text-red-600 dark:text-red-400' : 'text-aura-text'}`}>
        {label}
      </p>
      <p className="m-0 mt-0.5 text-xs text-aura-muted">{formatWhen(iso)}</p>
    </div>
  )
}

export function LifecycleRail({ steps }: { steps: LifecycleStep[] }) {
  return (
    <div className="overflow-x-auto">
      <ol className="m-0 flex min-w-max list-none items-start gap-0 p-0">
        {steps.map((step, index) => (
          <li key={step.label} className="flex items-start">
            <div className="flex w-[6.5rem] flex-col items-center text-center">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                  step.done
                    ? 'bg-emerald-500 text-white'
                    : step.current
                      ? 'bg-aura-primary text-white'
                      : 'bg-aura-hover text-aura-muted'
                }`}
              >
                {step.done ? '✓' : index + 1}
              </span>
              <span
                className={`mt-1 text-[11px] font-medium ${
                  step.current ? 'text-[color:var(--aura-primary-ink)]' : 'text-aura-text'
                }`}
              >
                {step.label}
              </span>
              {step.current ? (
                <span className="mt-0.5 text-[10px] font-semibold text-[color:var(--aura-primary-ink)]">{t(APP_ID, 'ui.current')}</span>
              ) : null}
            </div>
            {index < steps.length - 1 ? (
              <span
                className={`mt-3 h-0.5 w-6 ${step.done ? 'bg-emerald-400' : 'bg-aura-border'}`}
                aria-hidden
              />
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  )
}

export function GapCard({
  count,
  openCount,
  bySeverity,
}: {
  count: number
  openCount?: number
  bySeverity?: string
}) {
  return (
    <div className="rounded-lg border border-aura-border bg-aura-canvas px-3 py-2.5">
      <p className="m-0 text-[0.65rem] font-semibold uppercase tracking-wide text-aura-muted">
        {t(APP_ID, 'ui.gaps')}
      </p>
      <p className="m-0 mt-1 text-xl font-semibold text-aura-text">
        {t(APP_ID, 'ui.openCount', { n: formatNumber(openCount ?? count) })}
      </p>
      <p className="m-0 text-xs text-aura-muted">{bySeverity ?? t(APP_ID, 'ui.total', { n: formatNumber(count) })}</p>
    </div>
  )
}

export function ClarificationCard({
  count,
  pending,
}: {
  count: number
  pending?: number
}) {
  return (
    <div className="rounded-lg border border-aura-border bg-aura-canvas px-3 py-2.5">
      <p className="m-0 text-[0.65rem] font-semibold uppercase tracking-wide text-aura-muted">
        {t(APP_ID, 'ui.clarifications')}
      </p>
      <p className="m-0 mt-1 text-xl font-semibold text-aura-text">
        {t(APP_ID, 'ui.pendingCount', { n: formatNumber(pending ?? count) })}
      </p>
      <p className="m-0 text-xs text-aura-muted">{t(APP_ID, 'ui.total', { n: formatNumber(count) })}</p>
    </div>
  )
}

export function StageProgressGraph({
  stages,
}: {
  stages: { name: string; progress: number; state: string }[]
}) {
  return (
    <div className="flex h-16 items-end gap-1.5">
      {stages.map((stage) => (
        <div key={stage.name} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <span className="text-[10px] text-aura-muted">{stage.progress}%</span>
          <div className="flex h-12 w-full items-end rounded-t bg-aura-hover">
            <div
              className={`w-full rounded-t ${
                stage.state === 'Paused'
                  ? 'bg-amber-400'
                  : stage.state === 'Complete'
                    ? 'bg-emerald-500'
                    : 'bg-[linear-gradient(180deg,#ff4fa3,#8b5cf6)]'
              }`}
              style={{ height: `${Math.max(stage.progress, 4)}%` }}
              title={t(APP_ID, 'ui.stageProgressTitle', { name: stage.name, progress: stage.progress })}
            />
          </div>
          <span className="w-full truncate text-center text-[10px] text-aura-muted">
            {stage.name}
          </span>
        </div>
      ))}
    </div>
  )
}

/** A failed load: the catalog message, the SDK's problem text when there is one, and a retry. */
export function LoadFailed({ message, error, onRetry }: { message: string; error?: ApiError; onRetry(): void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/45 dark:bg-transparent dark:text-red-300"
    >
      <span>
        {message} {error && isProblemError(error) ? problemMessage(error) : null}
      </span>
      <button type="button" onClick={onRetry} className="cursor-pointer font-semibold text-red-800 underline dark:text-red-300">
        {t(APP_ID, 'load.retry')}
      </button>
    </div>
  )
}

/**
 * The SDK formats both shapes the rows hold (since 1.0.0-alpha.6): a calendar date `YYYY-MM-DD` as that
 * day in every time zone, and an RFC 3339 date-time as an instant. Anything else it returns as '',
 * and the raw value is shown instead.
 */
function localeDate(iso: string, options: Intl.DateTimeFormatOptions): string {
  return formatLocaleDate(iso, options) || iso
}

export function formatWhen(iso: string) {
  return localeDate(iso, { dateStyle: 'medium', timeStyle: 'short' })
}

export function formatDate(iso: string) {
  return localeDate(iso, { dateStyle: 'medium' })
}

export function relativeTime(iso: string) {
  const ms = Date.now() - calendarDate(iso).getTime()
  if (Number.isNaN(ms)) return iso
  const mins = Math.round(ms / 60_000)
  if (mins < 1) return t(APP_ID, 'time.justNow')
  if (mins < 60) return t(APP_ID, 'time.minutesAgo', { n: mins })
  const hours = Math.round(mins / 60)
  if (hours < 24) return t(APP_ID, 'time.hoursAgo', { n: hours })
  const days = Math.round(hours / 24)
  if (days === 1) return t(APP_ID, 'time.yesterday')
  return t(APP_ID, 'time.daysAgo', { n: days })
}

export function deadlineCountdown(iso: string) {
  const ms = calendarDate(iso).getTime() - Date.now()
  if (Number.isNaN(ms)) return iso
  if (ms < 0) {
    const days = Math.ceil(Math.abs(ms) / 86_400_000)
    return t(APP_ID, 'time.daysOverdue', { n: days })
  }
  const days = Math.floor(ms / 86_400_000)
  const hours = Math.floor((ms % 86_400_000) / 3_600_000)
  if (days === 0 && hours === 0) return t(APP_ID, 'time.dueToday')
  if (days === 0) return t(APP_ID, 'time.hoursRemaining', { n: hours })
  return t(APP_ID, 'time.daysHoursRemaining', { days, hours })
}

export function daysRemaining(iso: string, now: number) {
  const ms = calendarDate(iso).getTime() - now
  if (Number.isNaN(ms)) return iso
  return t(APP_ID, 'time.daysLeft', { n: Math.max(0, Math.ceil(ms / 86_400_000)) })
}

export function deadlineLabel(iso: string) {
  return deadlineCountdown(iso)
}

export function isOverdue(iso: string) {
  return calendarDate(iso).getTime() < Date.now()
}

export function deadlineRiskClass(iso: string) {
  const ms = calendarDate(iso).getTime() - Date.now()
  if (Number.isNaN(ms)) return 'text-aura-text'
  if (ms < 0) return 'text-red-600 dark:text-red-400'
  if (ms < 7 * 86_400_000) return 'text-amber-700 dark:text-amber-400'
  return 'text-aura-text'
}

export function lifecycleTone(state: string) {
  if (state === 'Awarded' || state === 'Submitted') return 'green' as const
  if (state === 'Withdrawn' || state === 'Lost') return 'red' as const
  if (state === 'Bid preparation' || state === 'Qualification') return 'blue' as const
  if (state === 'Intake') return 'amber' as const
  return 'neutral' as const
}
