import type { StageRun } from './stage-run'
export type LifecycleState =
  | 'Intake'
  | 'Qualification'
  | 'Bid preparation'
  | 'Submitted'
  | 'Awarded'
  | 'Lost'
  | 'Withdrawn'

export type StageState = 'Not started' | 'In progress' | 'Paused' | 'Complete' | 'Abandoned'

export type RestrictionLevel = 'Open' | 'Restricted'

import type { EligibilityState, EvidenceTier, GapReport, GenerationState } from './llm'

export type EvidenceStatus = 'Verified' | 'AI Extracted' | 'Missing' | 'Pending'

export type TenderListItem = {
  id: string
  reference: string
  title: string
  client: string
  lifecycleState: LifecycleState
  stageState: StageState
  stageName: string
  stageProgress: number
  submissionDeadline: string
  ownerDepartment: string
  restricted: boolean
  lastActivity: string
  assignedTo: string
}

export type IntakeItem = {
  id: string
  packageLabel: string
  receivedAt: string
  source: 'email' | 'upload'
  proposedClassification: string
  proposedRegime: string
  confidence: number
  documents: string[]
  claimedRoles: string[]
  completeness: 'Complete' | 'Partial' | 'Insufficient'
  completenessPercent: number
  extractionProgress: number
  extractionSteps: { label: string; done: boolean; inProgress?: boolean }[]
  status: 'Pending' | 'Accepted' | 'Rejected'
}

export type KtiOutcome = 'Found' | 'Not found' | 'Not applicable'

export type KtiField = {
  id: string
  group: KtiGroup
  label: string
  value: string
  outcome: KtiOutcome
  sourceDocument?: string
  sourcePage?: number
  sourceClause?: string
  extractedBy?: string
  correctedBy?: string
  /** Set when someone asks for the field to be extracted again. */
  reextractQueued?: boolean
  /** The version of `sourceDocument` the value was read from. */
  sourceVersion?: string
  /** The passage the value was read from. */
  excerpt?: string
  /** The evidence tier of the extraction the value came from (per extraction, not per field: LLM-FE-Q10). Absent when not found. */
  evidenceTier?: EvidenceTier
  /** A value a new extraction proposed. It is never accepted for the person: they accept or dismiss it. */
  suggestion?: { value: string; evidenceTier: EvidenceTier }
  translated: boolean
  sourceLanguage?: string
}

export type KtiGroup =
  | 'Submission mechanics'
  | 'Commercial terms'
  | 'Risk / liability'
  | 'Legal / jurisdictional'
  | 'Delivery obligations'
  | 'Correspondence'

/** Ingestion's state of one document version, as Tender relays it (VersionStatus I-2, QuarantineItem I-5). */
export type IngestionState = 'received' | 'parsing' | 'indexed' | 'superseded' | 'quarantined' | 'purged'

export type DocumentIngestion = {
  state: IngestionState
  /** Set while `received` or `parsing`: a dependency is down. Never a failure. */
  holdReason?: string
  /** ISO timestamp the hold began. */
  heldSince?: string
  /** Pages of an indexed version that could not be read. */
  pagesNeedsReview?: number
  /** Present when `state` is `quarantined`: Ingestion's closed `reason` and `cause` codes. */
  quarantine?: { reason: string; cause?: string; stageFailed?: string }
}

export type TenderDocument = {
  id: string
  name: string
  role: string
  version: string
  parseStatus: 'Queued' | 'Parsing' | 'Indexed' | 'Failed' | 'Quarantined' | 'Translated'
  language: string
  translationAvailable: boolean
  evidenceStatus: EvidenceStatus
  sha256?: string
  addendumImpact?: string
  impacts?: string[]
  /** Absent until Tender relays Ingestion's fields (LLM-FE-Q17); the page then shows `parseStatus` alone. */
  ingestion?: DocumentIngestion
}

export type RiskItem = {
  id: string
  category: 'Commercial' | 'Contractual' | 'Delivery'
  title: string
  severity: 'Low' | 'Medium' | 'High' | 'Critical'
  contributingFields: string[]
  evidence: string
  departmentInput?: string
}

/** `id` is the Stage key: what Tender sends the workflow engine as `business_key`. */
export type StageWorkflow = {
  id: string
  stageName: string
  workflowBinding: string
  stageState: StageState
  /** Every workflow run started for this Stage (its `business_key`), live or finished; see `runForStage`. */
  runs: StageRun[]
  /** Fixture-only until C7b: the free-text assignee override (LLD §7.13). */
  assignees: string[]
}

export type DeliverableItem = {
  id: string
  name: string
  stageName: string
  department: string
  contributingDepartments: string[]
  tiers: string[]
  sectionComplete: number
  sectionCount: number
  progress: number
  comments: number
  owedCorrections: number
  dependencies: string[]
  /** How far the AI may go for this Deliverable, from Tender's read (LLM-FE-Q6). */
  eligibility: EligibilityState
  /** R&G's capability name for this Deliverable, from Tender's Domain Profile. */
  capability: string
  sections: DeliverableSection[]
  /** A generation run already writing this Deliverable. */
  /** The run Start began. `startedAt` (ms since the epoch) lets a run Drafting never reported back end by age. */
  liveRun?: { generationId: string; startedAt?: number }
}

/** The generation state and the review state are two chips and are never merged (LLM spec §2.9). */
export type DeliverableSection = {
  ref: string
  /** The section type R-7 checks. */
  type: string
  title: string
  tier: EvidenceTier
  generationState?: GenerationState
  reviewState: 'Draft' | 'In review' | 'Returned' | 'Approved' | 'Abandoned'
}

export type GapResolution =
  | 'Re-extract'
  | 'Provide information'
  | 'Await external input'
  | 'Not in scope'
  | 'Accept assumption'

export type GapSeverity = 'High' | 'Med' | 'Low'

export type GapItem = {
  id: string
  summary: string
  type: string
  location: string
  severity: GapSeverity
  detectionMethod: string
  linkedSection?: string
  linkedField?: string
  linkedClarification?: string
  status: 'Open' | 'In progress' | 'Resolved'
  resolutionOutcome?: GapResolution
  resolutionNote?: string
  evidenceHistory?: string[]
  /** Set when the AI found the gap: Tender records R-7's report or `GenerationGapReported`. */
  foundBy?: 'ai_precheck' | 'ai_generation'
  gapReport?: GapReport
}

export type ClarificationItem = {
  id: string
  question: string
  raisingDepartment: string
  round: number
  issuedDate: string
  clientResponse?: string
  responseStatus: 'Draft' | 'Issued' | 'Sent' | 'Pending' | 'Responded' | 'Answered' | 'Accepted' | 'Follow-up'
  linkedGap?: string
}

export type DecisionItem = {
  id: string
  stage: string
  decision: string
  decider: string
  rationale: string
  inputs: string
  timestamp: string
  kind?: string
  /** The signed-in user who entered the record; the decider may be someone else (a board). */
  recordedBy?: string
}

export type SubmissionRecord = {
  id: string
  issuedBy: string
  submittedAt: string
  channel: string
  deliverables: { name: string; sha256: string; verified: boolean }[]
  externalInputs: string[]
  outstandingGaps: number
  outstandingClarifications: number
  finalWorkflowState?: string
}

export type AccessGrant = {
  id: string
  user: string
  level: 'View' | 'Edit' | 'Approve'
  grantor: string
  reason: string
  expiresAt: string
  revoked?: boolean
  /** Set by the IAM adapter: the grantee's user id and the row's `record_version` (a revoke sends it back). */
  userId?: string
  recordVersion?: number
}

export type ActivityItem = {
  id: string
  at: string
  actor: string
  kind: string
  summary: string
  source: 'human' | 'automation'
}

/** The approver's explicit bid choice. The advisory outcome never pre-selects it. */
export type BidChoice = 'Bid' | 'No-Bid' | 'Reject'

export type EvidenceGrade = 'A' | 'B' | 'C' | 'D' | 'Incomplete'

export type LifecycleStep = {
  label: string
  done: boolean
  current?: boolean
}

export type TenderDetail = TenderListItem & {
  description: string
  statusLabel: string
  gapCount: number
  gapOpenCount: number
  clarificationCount: number
  clarificationPendingCount: number
  myTaskCount: number
  deliverablesComplete: number
  deliverablesTotal: number
  ktiFound: number
  ktiTotal: number
  evidenceVerifiedPercent: number
  deliverableEvidence: string
  evidenceGrade: EvidenceGrade
  evidenceFreshness: string
  workflowProgress: number
  advisoryOutcome?: 'BID' | 'NO-BID' | 'REJECT'
  /** The evidence tier of the extraction behind the recommendation; absent is "Not graded". */
  advisoryEvidenceTier?: EvidenceTier
  advisoryConfidence?: number
  accessLevel?: 'View' | 'Edit' | 'Approve' | 'Admin'
  permissionDenied?: boolean
  restrictedAt?: string
  restrictedBy?: string
  /** Set when someone assigns a workflow. Absent until then. */
  workflowName?: string
  /** The recorded bid decision: set once an approver submits one (after step-up). */
  bidDecision?: BidChoice
  bidRationale?: string
  bidDecidedBy?: string
  bidDecidedAt?: string
  userTasks: { id: string; title: string; due: string }[]
  timeline: LifecycleStep[]
  ktiHighlights: { label: string; value: string }[]
}
