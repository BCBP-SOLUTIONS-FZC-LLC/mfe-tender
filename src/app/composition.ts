import { fixtureTenderRepository } from '../infrastructure/tender/fixture-repository'
import type { TenderRepository } from '../domain/tender/repository'

/** The repository this remote uses. Swap the adapter here when a tenders API exists. */
export const tenderRepository: TenderRepository = fixtureTenderRepository
