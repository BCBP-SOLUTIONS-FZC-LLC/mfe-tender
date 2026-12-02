// RunEventSource for the Stages pages (LLD §7.14): a re-read is due when the tab regains focus or becomes visible,
// when the browser comes back online, and every `intervalMs` (30 s) while the page is visible and online. Nothing
// fires while hidden or offline. A shared live-update client replaces this one later, behind the same port.
import type { RunEventSource } from '../../domain/repositories/workflow-ports'

export function createPollingEventSource(intervalMs = 30_000): RunEventSource {
  return {
    subscribe(onChange) {
      const active = () => document.visibilityState === 'visible' && navigator.onLine
      const fire = () => {
        if (active()) onChange()
      }
      const timer = setInterval(fire, intervalMs)
      window.addEventListener('focus', fire)
      window.addEventListener('online', fire)
      document.addEventListener('visibilitychange', fire)
      return () => {
        clearInterval(timer)
        window.removeEventListener('focus', fire)
        window.removeEventListener('online', fire)
        document.removeEventListener('visibilitychange', fire)
      }
    },
  }
}
