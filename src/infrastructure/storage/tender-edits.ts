import { storage } from '@bcbp-solutions-fzc-llc/frontend-sdk/storage'
import type { TenderPatch } from '../../domain/value-objects/tender-patch'
import { APP_ID } from '../../shared/constants/app'

export type { TenderPatch }

type Lists = Record<string, unknown>
type Patches = Record<string, TenderPatch>

const LISTS = 'tender.lists'
const PATCHES = 'tender.patches'

let lists: Lists = {}
let patches: Patches = {}
let hydrated = false
const listeners = new Set<() => void>()

function workspaceStore() {
  return storage(APP_ID)
}

function hydrate() {
  hydrated = true
  try {
    lists = workspaceStore().get<Lists>(LISTS) ?? {}
    patches = workspaceStore().get<Patches>(PATCHES) ?? {}
  } catch {
    lists = {}
    patches = {}
  }
}

// SDK storage has no change event. Another tab can save edits in the same workspace, and a sign-out or a
// workspace switch in another tab clears them, so the copy is read again whenever this tab is shown.
let watching = false
function watchVisibility() {
  if (watching || typeof document === 'undefined') return
  watching = true
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') resetTenderEdits()
  })
}

function ensure() {
  watchVisibility()
  if (!hydrated) hydrate()
}

function notify() {
  listeners.forEach((listener) => listener())
}

/** Reads storage again and tells subscribers. Runs when the tab is shown; tests call it after clearing storage. */
export function resetTenderEdits(): void {
  hydrated = false
  ensure()
  notify()
}

export function readList<T>(key: string): T[] | undefined {
  ensure()
  const value = lists[key]
  return Array.isArray(value) ? (value as T[]) : undefined
}

export function writeList<T>(key: string, rows: readonly T[]): void {
  ensure()
  lists = { ...lists, [key]: [...rows] }
  try {
    workspaceStore().set(LISTS, lists)
  } catch {
    // Signed-out storage refuses writes. The in-memory copy still lasts for this page view.
  }
  notify()
}

export function patchTender(id: string, patch: TenderPatch): void {
  ensure()
  patches = { ...patches, [id]: { ...patches[id], ...patch } }
  try {
    workspaceStore().set(PATCHES, patches)
  } catch {
    // Same as writeList: a signed-out page keeps the change until reload.
  }
  notify()
}

/** Every tender's stored patch. The object is replaced on each change, so it can be a snapshot. */
export function readPatches(): Readonly<Patches> {
  ensure()
  return patches
}

/** Calls `listener` after every list or patch write. Returns the unsubscribe. */
export function subscribePatches(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
