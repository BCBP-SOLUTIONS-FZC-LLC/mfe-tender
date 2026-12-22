import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { TenderTelemetry } from '../../../domain/events/tender-events'
import type { TenderPatch } from '../../../domain/value-objects/tender-patch'
import type { LlmPort } from '../../../domain/repositories/llm-port'
import type { TenderAccessPort } from '../../../domain/repositories/tender-access-port'
import type { TenderRepository } from '../../../domain/repositories/tender-repository'

/** What presentation is handed by the composition root (app/providers/composition.ts). */
export type TenderServices = {
  repository: TenderRepository
  telemetry: TenderTelemetry
  /** IAM's Tender ACL grants; absent where a test mounts only the repository. */
  access?: TenderAccessPort
  /** R&G's calls: the extraction, role proposal, pre-flight, start and diagnosis ports (LLD §15 item 29). */
  llm: LlmPort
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

/** The access-grants port; `live` says whether it is IAM's. */
export function useTenderAccessPort(): TenderAccessPort | undefined {
  return useTenderServices().access
}

/** R&G's port. */
export function useLlm(): LlmPort {
  return useTenderServices().llm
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
