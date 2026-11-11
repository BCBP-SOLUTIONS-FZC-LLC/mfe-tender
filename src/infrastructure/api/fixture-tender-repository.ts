import { patchTender, readList, readPatches, subscribePatches, writeList } from '../storage/tender-edits'
import type { TenderRepository } from '../../domain/repositories/tender-repository'
import {
  MOCK_ACCESS,
  MOCK_ACTIVITY,
  MOCK_CLARIFICATIONS,
  MOCK_DECISIONS,
  MOCK_DELIVERABLES,
  MOCK_DOCUMENTS,
  MOCK_GAPS,
  MOCK_INTAKE,
  MOCK_KTI_FIELDS,
  MOCK_RISKS,
  MOCK_STAGES,
  MOCK_SUBMISSION,
  MOCK_TENDERS,
  getTenderDetail,
} from './tender-fixtures'

/** Fixture adapter. Reads the bundled samples and writes the signed-in workspace store. */
export const fixtureTenderRepository: TenderRepository = {
  listTenders: () => MOCK_TENDERS,
  getTender: (id) => getTenderDetail(id) ?? null,
  listIntake: () => MOCK_INTAKE,
  savePatch: (id, patch) => patchTender(id, patch),
  readPatches: () => readPatches(),
  subscribePatches: (listener) => subscribePatches(listener),
  readRows: (key) => readList(key),
  saveRows: (key, rows) => writeList(key, rows),
  clarifications: () => MOCK_CLARIFICATIONS,
  documents: () => MOCK_DOCUMENTS,
  ktiFields: () => MOCK_KTI_FIELDS,
  grants: () => MOCK_ACCESS,
  stages: () => MOCK_STAGES,
  deliverables: () => MOCK_DELIVERABLES,
  decisions: () => MOCK_DECISIONS,
  gaps: () => MOCK_GAPS,
  risks: () => MOCK_RISKS,
  submission: () => MOCK_SUBMISSION,
  activity: () => MOCK_ACTIVITY,
}
