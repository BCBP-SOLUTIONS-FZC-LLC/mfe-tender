import { fixtureTenderRepository } from '../../infrastructure/api/fixture-tender-repository'
import { tenderTelemetry } from '../../infrastructure/telemetry/metrics'
import type { TenderTelemetry } from '../../domain/events/tender-events'
import type { TenderRepository } from '../../domain/repositories/tender-repository'

/** The repository this remote uses. Swap the adapter here when a tenders API exists. */
export const tenderRepository: TenderRepository = fixtureTenderRepository

/** The adapters presentation is given, through TenderServicesProvider in app/routes/index.tsx. */
export const tenderServices: { repository: TenderRepository; telemetry: TenderTelemetry } = {
  repository: tenderRepository,
  telemetry: tenderTelemetry,
}
