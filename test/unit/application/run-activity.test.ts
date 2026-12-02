import { describe, expect, it, vi } from 'vitest'
import type { RunEvent } from '../../../src/domain/entities/stage-run'
import { ACTIVITY_PAGE_SIZE, loadActivityPage } from '../../../src/application/queries/run-activity'

const ev = (id: string, actor?: string): RunEvent => ({ id, instanceId: 'r', eventType: 'TASK_CREATED', payload: {}, occurredAt: '2026-11-01T00:00:00Z', ...(actor ? { actor: { userId: actor } } : {}) })

describe('loadActivityPage', () => {
  it('asks for a page after the cursor, names the actors and leaves the system and an unnamed actor as they are', async () => {
    const listEvents = vi.fn(async () => ({ events: [ev('1', 'u1'), ev('2'), ev('3', 'u2')], nextCursor: 'c2' }))
    const users = vi.fn(async () => ({ users: [{ userId: 'u1', displayName: 'Ada' }], missing: ['u2'] }))
    const page = await loadActivityPage({ runs: { listEvents } as never, people: { users } as never }, 'r', 'c1')
    expect(listEvents).toHaveBeenCalledWith('r', { cursor: 'c1', limit: ACTIVITY_PAGE_SIZE }, undefined)
    expect(users).toHaveBeenCalledWith(['u1', 'u2'], undefined)
    expect(page.nextCursor).toBe('c2')
    expect(page.events.map((e) => e.actor)).toEqual([{ userId: 'u1', name: 'Ada' }, undefined, { userId: 'u2' }])
  })

  it('asks for the first page without a cursor, reads no names when nobody acted, and has no next cursor on the last page', async () => {
    const listEvents = vi.fn(async () => ({ events: [ev('1')] }))
    const users = vi.fn()
    const page = await loadActivityPage({ runs: { listEvents } as never, people: { users } as never }, 'r', undefined)
    expect(listEvents).toHaveBeenCalledWith('r', { limit: ACTIVITY_PAGE_SIZE }, undefined)
    expect(users).not.toHaveBeenCalled()
    expect(page).toEqual({ events: [ev('1')] })
  })

  it('still shows the events when the names cannot be read, and lets a failed page or an abort through', async () => {
    const events = { events: [ev('1', 'u1')] }
    const page = await loadActivityPage({ runs: { listEvents: async () => events } as never, people: { users: async () => Promise.reject(new Error('down')) } as never }, 'r', undefined)
    expect(page.events[0]!.actor).toEqual({ userId: 'u1' })
    await expect(loadActivityPage({ runs: { listEvents: async () => Promise.reject(new Error('page down')) } as never, people: {} as never }, 'r', undefined)).rejects.toThrow('page down')
    const controller = new AbortController()
    controller.abort()
    await expect(loadActivityPage({ runs: { listEvents: async () => events } as never, people: { users: async () => Promise.reject(new Error('aborted')) } as never }, 'r', undefined, controller.signal)).rejects.toThrow('aborted')
  })
})
