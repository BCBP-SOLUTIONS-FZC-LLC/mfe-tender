import { useEffect, useState } from 'react'
import { storage } from '@bcbp-solutions-fzc-llc/frontend-sdk/storage'
import type { TenderPatch } from '../../domain/tender/patch'
import { APP_ID } from '../configuration/messages'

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

function ensure() {
  if (!hydrated) hydrate()
}

function notify() {
  listeners.forEach((listener) => listener())
}

/** Drops the in-memory copy so the next read follows storage. Tests call this after clearing storage. */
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

export function useTenderPatches(): Patches {
  const [current, setCurrent] = useState<Patches>(() => {
    ensure()
    return patches
  })
  useEffect(() => {
    const sync = () => setCurrent(patches)
    listeners.add(sync)
    sync()
    return () => {
      listeners.delete(sync)
    }
  }, [])
  return current
}
