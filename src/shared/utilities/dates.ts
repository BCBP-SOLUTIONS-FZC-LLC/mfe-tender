// Day arithmetic only (days remaining, overdue, the deadline filters). Formatting is the SDK's:
// since 1.0.0-alpha.6 its formatDate takes a `YYYY-MM-DD` string itself, so never format through this.
// `new Date('2026-10-25')` is midnight UTC, the previous evening west of UTC; a due date is a day,
// not an instant, so for comparing it with "now" it is built from its parts in the page's time zone.
const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** The local Date for a `YYYY-MM-DD` calendar date; any other ISO string is parsed as an instant. */
export function calendarDate(iso: string): Date {
  const m = CALENDAR_DATE.exec(iso)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(iso)
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** The page's local calendar day as `YYYY-MM-DD` (not `toISOString()`, which is the UTC day). */
export function todayCalendarDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** The calendar date `days` after a `YYYY-MM-DD` date, in the page's time zone. */
export function addCalendarDays(iso: string, days: number): string {
  const d = calendarDate(iso)
  d.setDate(d.getDate() + days)
  return todayCalendarDate(d)
}
