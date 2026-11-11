import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { TenderTelemetry } from '../../../domain/events/tender-events'
import type { TenderPatch } from '../../../domain/value-objects/tender-patch'
import type { TenderRepository } from '../../../domain/repositories/tender-repository'

/** What presentation is handed by the composition root (app/providers/composition.ts). */
export type TenderServices = {
  repository: TenderRepository
  telemetry: TenderTelemetry
}

const TenderServicesContext = createContext<TenderServices | null>(null)

/** Mounted by app/routes/index.tsx with the composition root's adapters. */
export function TenderServicesProvider({ services, children }: { services: TenderServices; children: ReactNode }) {
  return <TenderServicesContext.Provider value={services}>{children}</TenderServicesContext.Provider>
}

function useTenderServices(): TenderServices {
  const services = useContext(TenderServicesContext)
  if (!services) throw new Error('TenderServicesProvider is missing: render pages through app/routes.')
  return services
}

/** The tender repository port. Pass it to the application use cases. */
export function useTenderRepository(): TenderRepository {
  return useTenderServices().repository
}

/** Where tender action events go. */
export function useTenderTelemetry(): TenderTelemetry {
  return useTenderServices().telemetry
}

/** Every tender's saved patch, re-rendering after each write. */
export function useTenderPatches(): Readonly<Record<string, TenderPatch>> {
  const repository = useTenderRepository()
  return useSyncExternalStore(repository.subscribePatches, repository.readPatches)
}
