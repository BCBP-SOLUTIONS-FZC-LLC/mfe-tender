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
  evidenceQuality: number
  comments: number
  owedCorrections: number
  dependencies: string[]
  canGenerate: boolean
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
