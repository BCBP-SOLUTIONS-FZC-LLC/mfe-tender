/** Compatibility path. Workspace storage lives in infrastructure/storage. */
export {
  patchTender,
  readList,
  resetTenderEdits,
  useTenderPatches,
  writeList,
} from '../infrastructure/storage/tender-edits'
export type { TenderPatch } from '../infrastructure/storage/tender-edits'
