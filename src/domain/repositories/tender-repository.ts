import type {
  ActivityItem,
  ClarificationItem,
  DecisionItem,
  DeliverableItem,
  GapItem,
  IntakeItem,
  KtiField,
  RiskItem,
  StageWorkflow,
  SubmissionRecord,
  TenderDetail,
  TenderDocument,
  TenderListItem,
  AccessGrant,
} from '../entities/tender'
import type { TenderPatch } from '../value-objects/tender-patch'

/**
 * Tender persistence. The domain names the operations. Infrastructure supplies
 * the fixture store now and an HTTP store when a tenders API exists.
 */
export interface TenderRepository {
  listTenders(): TenderListItem[]
  getTender(id: string): TenderDetail | null
  listIntake(): IntakeItem[]
  savePatch(id: string, patch: TenderPatch): void
  /** Every tender's saved patch. The same object until the next write, so callers may compare it. */
  readPatches(): Readonly<Record<string, TenderPatch>>
  /** Calls `listener` after each write. Returns the unsubscribe. */
  subscribePatches(listener: () => void): () => void
  readRows<T>(key: string): T[] | undefined
  saveRows<T>(key: string, rows: readonly T[]): void
  clarifications(): ClarificationItem[]
  documents(): TenderDocument[]
  ktiFields(): KtiField[]
  grants(): AccessGrant[]
  stages(): StageWorkflow[]
  deliverables(): DeliverableItem[]
  decisions(): DecisionItem[]
  gaps(): GapItem[]
  risks(): RiskItem[]
  submission(): SubmissionRecord
  activity(): ActivityItem[]
}
