import type { RunEvent, StageRun, VersionNode } from '../../domain/entities/stage-run'
import type {
  AccessGrant,
  ActivityItem,
  ClarificationItem,
  DecisionItem,
  DeliverableItem,
  GapItem,
  IntakeItem,
  KtiField,
  KtiGroup,
  RiskItem,
  StageWorkflow,
  SubmissionRecord,
  TenderDetail,
  TenderDocument,
  TenderListItem,
} from '../../domain/entities/tender'

export const MOCK_TENDERS: TenderListItem[] = [
  {
    id: 'tnd-1001',
    reference: 'TENDER-2026-00482',
    title: 'Digital Transformation Program',
    client: 'Ministry of Transport',
    lifecycleState: 'Bid preparation',
    stageState: 'In progress',
    stageName: 'Evaluation',
    stageProgress: 80,
    submissionDeadline: '2026-12-12T16:00:00Z',
    ownerDepartment: 'IT Department',
    restricted: true,
    lastActivity: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    assignedTo: 'A. Mendes',
  },
  {
    id: 'tnd-1002',
    reference: 'TENDER-2026-00483',
    title: 'Aviation ERP',
    client: 'Airport Authority',
    lifecycleState: 'Qualification',
    stageState: 'In progress',
    stageName: 'Qualification',
    stageProgress: 30,
    submissionDeadline: '2026-12-18T12:00:00Z',
    ownerDepartment: 'Ops Department',
    restricted: false,
    lastActivity: new Date(Date.now() - 26 * 3_600_000).toISOString(),
    assignedTo: 'R. Okonkwo',
  },
  {
    id: 'tnd-1003',
    reference: 'TN-2026-033',
    title: 'Village Water Network Phase 2',
    client: 'Ministry of Rural Development',
    lifecycleState: 'Intake',
    stageState: 'Not started',
    stageName: 'Intake',
    stageProgress: 0,
    submissionDeadline: '2026-12-02T17:00:00Z',
    ownerDepartment: 'Water',
    restricted: false,
    lastActivity: '2026-10-27T11:05:00Z',
    assignedTo: 'Unassigned',
  },
  {
    id: 'tnd-1004',
    reference: 'TN-2026-019',
    title: 'Refinery Turnaround Scaffolding',
    client: 'PetroChem Gulf',
    lifecycleState: 'Submitted',
    stageState: 'Complete',
    stageName: 'Submission',
    stageProgress: 100,
    submissionDeadline: '2026-10-12T14:00:00Z',
    ownerDepartment: 'Industrial',
    restricted: true,
    lastActivity: '2026-10-12T13:58:00Z',
    assignedTo: 'S. Patel',
  },
]

export const MOCK_INTAKE: IntakeItem[] = [
  {
    id: 'inq-781',
    packageLabel: 'Enquiry Package #781',
    receivedAt: new Date().toISOString().replace(/T.*/, 'T09:12:00Z'),
    source: 'email',
    proposedClassification: 'Open Procurement',
    proposedRegime: 'Public Sector Procurement',
    confidence: 92,
    documents: Array.from({ length: 14 }, (_, i) => `Doc-${i + 1}.pdf`),
    claimedRoles: ['Legal', 'Commercial', 'Technical'],
    completeness: 'Partial',
    completenessPercent: 87,
    extractionProgress: 72,
    extractionSteps: [
      { label: 'Documents', done: true },
      { label: 'Clauses', done: true },
      { label: 'Deadlines', done: true },
      { label: 'Risks', done: false, inProgress: true },
    ],
    status: 'Pending',
  },
  {
    id: 'inq-802',
    packageLabel: 'Enquiry Package #802',
    receivedAt: '2026-10-28T18:05:00Z',
    source: 'upload',
    proposedClassification: 'Framework call-off',
    proposedRegime: 'Utilities',
    confidence: 81,
    documents: ['RFQ.pdf', 'Annex-A.pdf'],
    claimedRoles: ['Specialist subcontractor'],
    completeness: 'Complete',
    completenessPercent: 100,
    extractionProgress: 100,
    extractionSteps: [
      { label: 'Documents', done: true },
      { label: 'Clauses', done: true },
      { label: 'Deadlines', done: true },
      { label: 'Risks', done: true },
    ],
    status: 'Pending',
  },
  {
    id: 'inq-803',
    packageLabel: 'Enquiry Package #803',
    receivedAt: '2026-10-27T10:41:00Z',
    source: 'email',
    proposedClassification: 'Consultancy',
    proposedRegime: 'Private',
    confidence: 64,
    documents: ['Brief.docx'],
    claimedRoles: ['Designer'],
    completeness: 'Insufficient',
    completenessPercent: 34,
    extractionProgress: 34,
    extractionSteps: [
      { label: 'Documents', done: true },
      { label: 'Clauses', done: false, inProgress: true },
      { label: 'Deadlines', done: false },
      { label: 'Risks', done: false },
    ],
    status: 'Pending',
  },
]

const KTI_GROUPS: KtiGroup[] = [
  'Submission mechanics',
  'Commercial terms',
  'Risk / liability',
  'Legal / jurisdictional',
  'Delivery obligations',
  'Correspondence',
]

const KTI_LABELS: Record<KtiGroup, string[]> = {
  'Submission mechanics': [
    'Submission deadline',
    'Submission channel',
    'Portal URL',
    'Required formats',
    'Electronic vs hard copy',
    'Number of copies',
    'Envelope structure',
    'Language of submission',
    'Page limits',
    'Mandatory forms',
    'Bid bond required',
    'Bid Security Amount',
  ],
  'Commercial terms': [
    'Contract value estimate',
    'Currency',
    'Payment terms',
    'Retention',
    'Advance payment',
    'Price adjustment',
    'Taxes & duties',
    'Incoterms',
    'Liquidated damages',
    'Bonus for early completion',
    'Insurance requirements',
    'Performance bond',
  ],
  'Risk / liability': [
    'Liability cap',
    'Consequential damages',
    'Indemnities',
    'Force majeure',
    'Ground conditions risk',
    'Design risk allocation',
    'Interface risk',
    'Delay damages formula',
    'Termination for convenience',
    'Warranty period',
    'Defects liability',
    'Parent company guarantee',
  ],
  'Legal / jurisdictional': [
    'Governing law',
    'Dispute resolution',
    'Arbitration seat',
    'Court jurisdiction',
    'Language of contract',
    'Sanctions clauses',
    'Anti-bribery requirements',
    'Data protection',
    'IP ownership',
    'Confidentiality term',
    'Export controls',
    'Local content rules',
  ],
  'Delivery obligations': [
    'Scope summary',
    'Key milestones',
    'Programme duration',
    'Access constraints',
    'Working hours',
    'HSE standards',
    'QA/QC requirements',
    'Key personnel',
    'Subcontracting limits',
    'Client-furnished items',
    'Testing & commissioning',
    'Training & handover',
  ],
  Correspondence: [
    'Client contact',
    'Clarification deadline',
    'Clarification channel',
    'Site visit date',
    'Pre-bid meeting',
    'Addendum process',
    'Communication language',
    'Copy list requirements',
    'Confidential marking',
    'Return of documents',
  ],
}

function buildKtiFields(): KtiField[] {
  const fields: KtiField[] = []
  let n = 0
  for (const group of KTI_GROUPS) {
    for (const label of KTI_LABELS[group]) {
      n += 1
      const outcome = n % 11 === 0 ? 'Not applicable' : n % 7 === 0 ? 'Not found' : 'Found'
      fields.push({
        id: `kti-${n}`,
        group,
        label,
        value:
          label === 'Bid Security Amount' && outcome === 'Found'
            ? 'SAR 2,500,000'
            : outcome === 'Found'
              ? n % 5 === 0
                ? 'See clause summary'
                : `Sample value ${n}`
              : outcome === 'Not applicable'
                ? '—'
                : '',
        outcome,
        sourceDocument: outcome === 'Found' ? 'RFP.pdf' : undefined,
        sourcePage: outcome === 'Found' ? (n % 40) + 1 : undefined,
        sourceClause: outcome === 'Found' ? `Clause ${(n % 12) + 1}.${(n % 5) + 1}` : undefined,
        sourceVersion: outcome === 'Found' ? 'v3' : undefined,
        excerpt: outcome === 'Found' ? `…${label.toLowerCase()} is stated in clause ${(n % 12) + 1}.${(n % 5) + 1} of the conditions…` : undefined,
        evidenceTier: outcome === 'Found' ? (n % 4 === 0 ? 'PARTIAL' : n % 9 === 0 ? 'NOT_COMPUTED' : 'SUPPORTED') : undefined,
        extractedBy: outcome === 'Found' ? 'AI' : undefined,
        correctedBy: n % 13 === 0 ? 'Legal Team' : undefined,
        translated: n % 9 === 0,
        sourceLanguage: n % 9 === 0 ? 'Arabic' : undefined,
      })
    }
  }
  return fields
}

export const MOCK_KTI_FIELDS = buildKtiFields()

/** The evidence tier of each tender's recommendation: all four tiers show, and a tender with none is Not graded. */
const ADVISORY_TIER: Record<string, TenderDetail['advisoryEvidenceTier']> = {
  'tnd-1001': 'PARTIAL',
  'tnd-1002': 'SUPPORTED',
  'tnd-1003': 'INSUFFICIENT',
  'tnd-1004': 'NOT_COMPUTED',
}

export function getTenderDetail(id: string): TenderDetail | undefined {
  const base = MOCK_TENDERS.find((t) => t.id === id)
  if (!base) return undefined
  const isSubmitted = base.lifecycleState === 'Submitted' || base.lifecycleState === 'Awarded'
  return {
    ...base,
    description:
      'Digital transformation covering platforms, integration, cybersecurity and change management.',
    statusLabel: 'Active',
    gapCount: 12,
    gapOpenCount: 12,
    clarificationCount: 4,
    clarificationPendingCount: 4,
    myTaskCount: 7,
    deliverablesComplete: 7,
    deliverablesTotal: 11,
    ktiFound: 63,
    ktiTotal: 70,
    evidenceVerifiedPercent: 89,
    deliverableEvidence: '7 / 11 Complete',
    evidenceGrade: base.restricted ? 'B' : 'A',
    evidenceFreshness: base.lastActivity,
    workflowProgress: base.stageProgress,
    advisoryOutcome: 'BID',
    advisoryConfidence: 83,
    advisoryEvidenceTier: ADVISORY_TIER[id],
    accessLevel: 'Admin',
    restrictedAt: base.restricted ? '2026-11-01T10:00:00Z' : undefined,
    restrictedBy: base.restricted ? 'Tender Director' : undefined,
    userTasks: [
      { id: 'task-1', title: 'Confirm LD formula', due: '2026-11-05' },
      { id: 'task-2', title: 'Upload HSE plan v2', due: '2026-11-06' },
      { id: 'task-3', title: 'Review commercial risks', due: '2026-11-07' },
      { id: 'task-4', title: 'Respond to clarifications', due: '2026-11-08' },
      { id: 'task-5', title: 'Validate KTI missing fields', due: '2026-11-08' },
      { id: 'task-6', title: 'Approve technical sections', due: '2026-11-09' },
      { id: 'task-7', title: 'Prepare submission pack', due: '2026-11-10' },
    ],
    timeline: [
      { label: 'Intake', done: true },
      { label: 'Qualification', done: true },
      { label: 'Bid/No-Bid', done: true },
      { label: 'Drafting', done: isSubmitted, current: !isSubmitted && base.lifecycleState === 'Bid preparation' },
      { label: 'Review', done: isSubmitted, current: false },
      { label: 'Won', done: base.lifecycleState === 'Awarded', current: false },
    ].map((step, index, arr) => {
      if (step.current) return step
      const firstOpen = arr.findIndex((s) => !s.done)
      return { ...step, current: index === firstOpen }
    }),
    ktiHighlights: [
      { label: 'Submission channel', value: 'Government Portal' },
      { label: 'Currency', value: 'SAR' },
      { label: 'Governing law', value: 'Saudi law' },
      { label: 'Clarification deadline', value: '2026-11-20' },
    ],
  }
}

type Q = { reason: string; cause?: string }

/**
 * One document per Ingestion state, hold and quarantine reason (LLM spec §9.5), so every C4 notice and remedy can be seen
 * and tested: `doc-1x` are the other states and holds, `doc-2x` the quarantine reasons, `doc-3x` the stage failures.
 */
function aiStateDocuments(): TenderDocument[] {
  const base = { language: 'English', translationAvailable: false } as const
  const doc = (n: number, name: string, role: string, parseStatus: TenderDocument['parseStatus'], ingestion: TenderDocument['ingestion'], evidence: TenderDocument['evidenceStatus'] = 'Missing'): TenderDocument => ({
    id: `doc-${n}`, name, role, version: 'v1', parseStatus, evidenceStatus: evidence, ingestion, ...base,
  })
  const quarantined = (n: number, name: string, role: string, q: Q) => doc(n, name, role, 'Quarantined', { state: 'quarantined', quarantine: q })
  return [
    doc(10, 'Cover-letter.docx', 'Client Documents', 'Queued', { state: 'received' }, 'Pending'),
    doc(11, 'Scope-of-works-v1.pdf', 'Technical Documents', 'Indexed', { state: 'superseded' }, 'Verified'),
    doc(12, 'Old-pricing-draft.xlsx', 'Commercial Documents', 'Indexed', { state: 'purged' }, 'Missing'),
    doc(13, 'Method-statement.pdf', 'Technical Documents', 'Parsing', { state: 'parsing', holdReason: 'collection_frozen', heldSince: '2026-12-19T07:45:00Z' }, 'Pending'),
    doc(14, 'Security-policy.pdf', 'Legal Documents', 'Parsing', { state: 'parsing', holdReason: 'key_access_denied', heldSince: '2026-12-19T11:10:00Z' }, 'Pending'),
    doc(15, 'Insurance-certificate.pdf', 'Legal Documents', 'Indexed', { state: 'indexed', pagesNeedsReview: 1 }, 'AI Extracted'),
    doc(16, 'Org-chart.pdf', 'Client Documents', 'Indexed', { state: 'indexed' }, 'Verified'),
    quarantined(20, 'Photos.heic', 'Site Photos', { reason: 'unsupported_format' }),
    quarantined(21, 'Survey-data.csv', 'Technical Documents', { reason: 'size_exceeded' }),
    quarantined(22, 'Blank-scan.pdf', 'Client Documents', { reason: 'empty_extraction' }),
    quarantined(23, 'Large-scan.pdf', 'Technical Documents', { reason: 'parse_timeout' }),
    quarantined(24, 'Contract-template.docx', 'Legal Documents', { reason: 'collection_contract_violation' }),
    quarantined(25, 'Late-upload.pdf', 'Client Documents', { reason: 'collection_purging' }),
    quarantined(26, 'Malformed-request.pdf', 'Client Documents', { reason: 'input_contract_violation' }),
    quarantined(27, 'Unknown-reason.pdf', 'Client Documents', { reason: 'a_reason_from_a_newer_ingestion' }),
    quarantined(30, 'Protected-spec.pdf', 'Technical Documents', { reason: 'stage_failure', cause: 'password_protected' }),
    quarantined(31, 'Truncated-drawings.pdf', 'Technical Documents', { reason: 'stage_failure', cause: 'corrupt_file' }),
    quarantined(32, 'Shared-folder-link.pdf', 'Client Documents', { reason: 'stage_failure', cause: 'source_unavailable' }),
    quarantined(33, 'Encrypted-source.pdf', 'Legal Documents', { reason: 'stage_failure', cause: 'source_decrypt_failed' }),
    quarantined(34, 'Waiting-too-long.pdf', 'Client Documents', { reason: 'stage_failure', cause: 'hold_timeout' }),
    quarantined(35, 'Slow-stage.pdf', 'Client Documents', { reason: 'stage_failure', cause: 'stage_timeout' }),
    quarantined(36, 'Dead-lettered.pdf', 'Client Documents', { reason: 'stage_failure', cause: 'dlq_drained' }),
    quarantined(37, 'Odd-failure.pdf', 'Client Documents', { reason: 'stage_failure', cause: 'unclassified' }),
    quarantined(38, 'New-cause.pdf', 'Client Documents', { reason: 'stage_failure', cause: 'a_cause_from_a_newer_ingestion' }),
  ]
}

export const MOCK_DOCUMENTS: TenderDocument[] = [
  {
    id: 'doc-1',
    name: 'RFP_v3.pdf',
    role: 'Client Documents',
    version: 'v3',
    parseStatus: 'Indexed',
    language: 'Arabic',
    translationAvailable: true,
    evidenceStatus: 'Verified',
    sha256: 'a3f19c2e…',
    ingestion: { state: 'indexed', pagesNeedsReview: 3 },
  },
  {
    id: 'doc-2',
    name: 'Pricing.xlsx',
    role: 'Commercial Documents',
    version: 'v2',
    parseStatus: 'Parsing',
    language: 'English',
    translationAvailable: false,
    evidenceStatus: 'Pending',
    ingestion: { state: 'parsing', holdReason: 'rg_unavailable', heldSince: '2026-12-18T09:30:00Z' },
  },
  {
    id: 'doc-3',
    name: 'Addendum_04.pdf',
    role: 'Addenda',
    version: 'v1',
    parseStatus: 'Translated',
    language: 'French',
    translationAvailable: true,
    evidenceStatus: 'Verified',
    sha256: '88b011ad…',
    addendumImpact: 'Affects commercial terms, submission date and insurance clause.',
    impacts: ['Commercial Terms', 'Submission Date', 'Insurance Clause'],
  },
  {
    id: 'doc-4',
    name: 'Drawings-package.zip',
    role: 'Technical Documents',
    version: 'v2',
    parseStatus: 'Quarantined',
    language: 'n/a',
    translationAvailable: false,
    evidenceStatus: 'Missing',
    ingestion: { state: 'quarantined', quarantine: { reason: 'limit_exceeded', cause: 'expansion_ratio' } },
  },
  {
    id: 'doc-5',
    name: 'Conditions.pdf',
    role: 'Legal Documents',
    version: 'v1',
    parseStatus: 'Indexed',
    language: 'English',
    translationAvailable: false,
    evidenceStatus: 'Verified',
    sha256: 'c01d77fe…',
  },
  {
    id: 'doc-6',
    name: 'Tech-Spec.pdf',
    role: 'Technical Documents',
    version: 'v4',
    parseStatus: 'Indexed',
    language: 'English',
    translationAvailable: true,
    evidenceStatus: 'AI Extracted',
    sha256: 'd4e2aa91…',
    ingestion: { state: 'indexed' },
  },
  {
    id: 'doc-7',
    name: 'Site-visit-notes.docx',
    role: 'Site Photos',
    version: 'v1',
    parseStatus: 'Quarantined',
    language: 'English',
    translationAvailable: false,
    evidenceStatus: 'Missing',
    ingestion: { state: 'quarantined', quarantine: { reason: 'out_of_taxonomy' } },
  },
  {
    id: 'doc-8',
    name: 'BoQ-rev2.xlsx',
    role: 'Commercial Documents',
    version: 'v2',
    parseStatus: 'Quarantined',
    language: 'English',
    translationAvailable: false,
    evidenceStatus: 'Missing',
    ingestion: { state: 'quarantined', quarantine: { reason: 'store_failure', cause: 'retry_exhausted' } },
  },
  ...aiStateDocuments(),
]

export const MOCK_RISKS: RiskItem[] = [
  {
    id: 'risk-1',
    category: 'Commercial',
    title: 'LD rate exceeds contingency',
    severity: 'Medium',
    contributingFields: ['Liquidated damages', 'Programme duration'],
    evidence: 'Unlimited liability exposure in commercial schedule',
    departmentInput: 'Commercial recommends cap negotiation',
  },
  {
    id: 'risk-2',
    category: 'Contractual',
    title: 'Unlimited consequential liability',
    severity: 'High',
    contributingFields: ['Liability cap', 'Consequential damages'],
    evidence: 'Unlimited liability clause',
  },
  {
    id: 'risk-3',
    category: 'Delivery',
    title: 'Tight implementation timeline',
    severity: 'Low',
    contributingFields: ['Access constraints', 'Working hours'],
    evidence: 'Missing escalation process',
    departmentInput: 'Delivery can absorb with extended programme',
  },
]

const WORKFLOW_ID = 'wf-government-review'
const VERSION_ID = 'wfv-government-review-5'
const FIXTURE_STARTER = { userId: 'u-fixture-admin', name: 'Tender Admin' }

const STEP = (nodeKey: string, name: string, roleLevel: string): VersionNode => ({
  nodeKey,
  nodeId: nodeKey,
  name,
  stageType: roleLevel === 'approver' ? 'approve' : roleLevel === 'reviewer' ? 'review' : 'prep',
  roleLevel,
  departmentLabel: 'Tender Management',
  iamDepartmentId: 'dept-tender-management',
  defaultUserIds: [],
})

function fixtureRun(
  stageId: string,
  status: StageRun['status'],
  steps: VersionNode[],
  doneKeys: string[],
  people: string[],
  extra: Partial<StageRun> = {},
): StageRun {
  const open = steps.find((n) => !doneKeys.includes(n.nodeKey))
  return {
    id: `run-${stageId}`,
    workflowId: WORKFLOW_ID,
    workflowVersionId: VERSION_ID,
    workflowName: 'Government Tender Review',
    versionNumber: 5,
    businessKey: stageId,
    status,
    currentNodeKeys: status === 'RUNNING' && open ? [open.nodeKey] : [],
    savedNodeKeys: [],
    startedBy: FIXTURE_STARTER,
    startedAt: '2026-10-01T09:00:00Z',
    completedAt: status === 'COMPLETED' ? '2026-10-20T15:00:00Z' : undefined,
    recordVersion: 1,
    versionNodes: steps,
    // As the engine does: a task exists for each finished step and the open one, none for a step not reached yet.
    tasks: steps.flatMap((n, i) => (doneKeys.includes(n.nodeKey) || n === open ? [n] : []).map(() => ({
      id: `task-${stageId}-${i}`,
      nodeKey: n.nodeKey,
      status: doneKeys.includes(n.nodeKey) ? 'COMPLETED' : n === open ? 'IN_PROGRESS' : 'READY',
      assigneeMode: 'single',
      assigneeCount: 1,
      recordVersion: 1,
      assignees: people.map((name) => ({ userId: `u-${name}`, name })),
    }))),
    ...extra,
  }
}

/** An activity event for a fixture run. `actor` unset is the system. */
function fixtureEvent(runId: string, n: number, eventType: string, occurredAt: string, over: Partial<RunEvent> = {}): RunEvent {
  return { id: `ev-${runId}-${n}`, instanceId: runId, eventType, payload: {}, occurredAt, ...over }
}

const REVIEW_STEPS = [STEP('intake', 'Intake review', 'preparator'), STEP('legal', 'Legal Review', 'reviewer'), STEP('signoff', 'Sign-off', 'approver')]
const ADMIN = { userId: 'u-fixture-admin', name: 'Tender Admin' }

const QUALIFICATION_STEPS = [STEP('eligibility', 'Eligibility check', 'preparator'), STEP('completeness', 'Document completeness', 'reviewer'), STEP('conflict', 'Conflict check', 'approver')]
const BID_STEPS = [STEP('risk', 'Risk review', 'reviewer'), STEP('decision', 'Decision record', 'approver')]
const DRAFTING_STEPS = [STEP('legal', 'Legal Review', 'reviewer'), STEP('commercial', 'Commercial Review', 'reviewer'), STEP('technical', 'Technical Approval', 'approver'), STEP('executive', 'Executive Signoff', 'approver')]

export const MOCK_STAGES: StageWorkflow[] = [
  {
    id: 'st-1',
    stageName: 'Qualification',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'Complete',
    assignees: ['Tender Admin'],
    runs: [fixtureRun('st-1', 'COMPLETED', QUALIFICATION_STEPS, QUALIFICATION_STEPS.map((n) => n.nodeKey), ['Tender Admin'])],
  },
  {
    id: 'st-2',
    stageName: 'Bid/No-Bid',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'Complete',
    assignees: ['Tender Admin', 'Commercial'],
    runs: [fixtureRun('st-2', 'COMPLETED', BID_STEPS, BID_STEPS.map((n) => n.nodeKey), ['Tender Admin', 'Commercial'])],
  },
  {
    id: 'st-3',
    stageName: 'Drafting',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'In progress',
    assignees: ['Civil Lead', 'HSE'],
    runs: [fixtureRun('st-3', 'RUNNING', DRAFTING_STEPS, ['legal', 'commercial'], ['Civil Lead', 'HSE'])],
  },
  {
    id: 'st-4',
    stageName: 'Review',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'Not started',
    assignees: ['Commercial'],
    runs: [],
  },
  {
    id: 'st-5',
    stageName: 'Submission',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'Not started',
    assignees: [],
    runs: [],
  },
  // Every other run state the screens draw, so the Stages tab and the run pages can be seen in each (2026-12-15).
  {
    id: 'st-6',
    stageName: 'Legal clearance (paused by an admin)',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'In progress',
    assignees: ['Civil Lead'],
    runs: [
      fixtureRun('st-6', 'PAUSED', REVIEW_STEPS, ['intake'], ['Civil Lead'], {
        events: [
          fixtureEvent('run-st-6', 1, 'INSTANCE_STARTED', '2026-10-01T09:00:00Z', { actor: ADMIN }),
          fixtureEvent('run-st-6', 2, 'INSTANCE_PAUSED', '2026-10-03T10:30:00Z', { actor: ADMIN, payload: { reason: 'Waiting for the client to confirm the scope' } }),
        ],
      }),
    ],
  },
  {
    id: 'st-7',
    stageName: 'Pricing (parked by the system)',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'In progress',
    assignees: ['Commercial'],
    runs: [
      fixtureRun('st-7', 'PAUSED', REVIEW_STEPS, ['intake'], ['Commercial'], {
        events: [
          fixtureEvent('run-st-7', 1, 'INSTANCE_STARTED', '2026-10-01T09:00:00Z', { actor: ADMIN }),
          fixtureEvent('run-st-7', 2, 'INSTANCE_PAUSED', '2026-10-02T08:00:00Z', { payload: { reason: 'No assignee for the Legal Review step' } }),
        ],
      }),
    ],
  },
  {
    id: 'st-8',
    stageName: 'Technical (a branch failed)',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'In progress',
    assignees: ['HSE'],
    runs: [
      fixtureRun('st-8', 'DEGRADED', REVIEW_STEPS, ['intake'], ['HSE'], {
        events: [
          fixtureEvent('run-st-8', 1, 'INSTANCE_STARTED', '2026-10-01T09:00:00Z', { actor: ADMIN }),
          fixtureEvent('run-st-8', 2, 'TASK_FAILED', '2026-10-04T11:00:00Z', { nodeKey: 'legal' }),
          fixtureEvent('run-st-8', 3, 'INSTANCE_DEGRADED', '2026-10-04T11:00:01Z', { nodeKey: 'legal' }),
        ],
      }),
    ],
  },
  {
    id: 'st-9',
    stageName: 'Compliance (failed)',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'In progress',
    assignees: ['Tender Admin'],
    runs: [
      fixtureRun('st-9', 'FAILED', REVIEW_STEPS, [], ['Tender Admin'], {
        completedAt: '2026-10-05T12:00:00Z',
        events: [
          fixtureEvent('run-st-9', 1, 'INSTANCE_STARTED', '2026-10-01T09:00:00Z', { actor: ADMIN }),
          fixtureEvent('run-st-9', 2, 'INSTANCE_FAILED', '2026-10-05T12:00:00Z'),
        ],
      }),
    ],
  },
  {
    id: 'st-10',
    stageName: 'Final review (restarted)',
    workflowBinding: 'Government Tender Review V5',
    stageState: 'In progress',
    assignees: ['Civil Lead', 'Commercial'],
    runs: [
      // The earlier run was terminated; the live one began after it, with an overdue task and a step nobody is assigned to.
      fixtureRun('st-10', 'RUNNING', REVIEW_STEPS, ['intake'], ['Civil Lead'], {
        id: 'run-st-10-b',
        startedAt: '2026-11-10T09:00:00Z',
        tasks: [
          { id: 'task-st-10-0', nodeKey: 'intake', status: 'COMPLETED', assigneeMode: 'single', assigneeCount: 1, recordVersion: 1, completedAt: '2026-11-11T09:00:00Z', assignees: [{ userId: 'u-Civil Lead', name: 'Civil Lead' }] },
          { id: 'task-st-10-1', nodeKey: 'legal', status: 'IN_PROGRESS', assigneeMode: 'all', assigneeCount: 2, recordVersion: 1, dueAt: '2026-11-20T17:00:00Z', assignees: [{ userId: 'u-Civil Lead', name: 'Civil Lead' }, { userId: 'u-Commercial', name: 'Commercial' }] },
          { id: 'task-st-10-2', nodeKey: 'signoff', status: 'READY', assigneeMode: 'single', assigneeCount: 0, recordVersion: 1, assignees: [] },
        ],
        events: [
          fixtureEvent('run-st-10-b', 1, 'INSTANCE_STARTED', '2026-11-10T09:00:00Z', { actor: ADMIN }),
          fixtureEvent('run-st-10-b', 2, 'TASK_SLA_BREACHED', '2026-11-20T17:00:01Z', { nodeKey: 'legal' }),
        ],
      }),
      fixtureRun('st-10', 'TERMINATED', REVIEW_STEPS, ['intake'], ['Civil Lead'], {
        id: 'run-st-10-a',
        startedAt: '2026-10-01T09:00:00Z',
        completedAt: '2026-10-09T09:00:00Z',
        events: [
          fixtureEvent('run-st-10-a', 1, 'INSTANCE_STARTED', '2026-10-01T09:00:00Z', { actor: ADMIN }),
          fixtureEvent('run-st-10-a', 2, 'INSTANCE_TERMINATED', '2026-10-09T09:00:00Z', { actor: ADMIN, payload: { reason: 'The scope changed' } }),
        ],
      }),
    ],
  },
]

export const MOCK_DELIVERABLES: DeliverableItem[] = [
  {
    id: 'del-1',
    name: 'Technical Proposal',
    stageName: 'Drafting',
    department: 'Technical',
    contributingDepartments: ['Technical', 'HSE'],
    tiers: ['Preparation', 'Review', 'Approval'],
    sectionComplete: 47,
    sectionCount: 52,
    progress: 80,
    comments: 14,
    owedCorrections: 3,
    dependencies: ['Pricing Sheet', 'Risk Approval'],
    eligibility: 'GENERATABLE',
    capability: 'technical-proposal',
    sections: [
      { ref: 's-1.1', type: 'executive_summary', title: '1.1 Executive summary', tier: 'SUPPORTED', generationState: 'complete', reviewState: 'Approved' },
      { ref: 's-3.2', type: 'method_statement', title: '3.2 Method statement', tier: 'PARTIAL', generationState: 'complete', reviewState: 'In review' },
      { ref: 's-4.1', type: 'bill_of_quantities', title: '4.1 Bill of quantities', tier: 'INSUFFICIENT', generationState: 'gap', reviewState: 'Draft' },
    ],
  },
  {
    id: 'del-2',
    name: 'Commercial Proposal',
    stageName: 'Drafting',
    department: 'Commercial',
    contributingDepartments: ['Commercial', 'Finance'],
    tiers: ['Preparation', 'Review', 'Approval'],
    sectionComplete: 18,
    sectionCount: 24,
    progress: 55,
    comments: 6,
    owedCorrections: 2,
    dependencies: ['BoQ clarification'],
    eligibility: 'PARTIALLY_GENERATABLE',
    capability: 'commercial-proposal',
    sections: [
      { ref: 's-2.1', type: 'pricing_summary', title: '2.1 Pricing summary', tier: 'SUPPORTED', generationState: 'complete', reviewState: 'Approved' },
      { ref: 's-2.4', type: 'payment_terms', title: '2.4 Payment terms', tier: 'NOT_COMPUTED', generationState: 'complete', reviewState: 'Draft' },
    ],
  },
  {
    id: 'del-3',
    name: 'Compliance Pack',
    stageName: 'Drafting',
    department: 'Legal',
    contributingDepartments: ['Legal'],
    tiers: ['Preparation', 'Review', 'Approval'],
    sectionComplete: 9,
    sectionCount: 12,
    progress: 70,
    comments: 2,
    owedCorrections: 0,
    dependencies: [],
    eligibility: 'GENERATABLE',
    capability: 'compliance-pack',
    liveRun: { generationId: 'gen-live-1', startedAt: Date.now() - 10 * 60_000 },
    sections: [
      { ref: 's-5.1', type: 'compliance_matrix', title: '5.1 Compliance matrix', tier: 'SUPPORTED', generationState: 'generating', reviewState: 'Draft' },
      { ref: 's-5.2', type: 'legal_declarations', title: '5.2 Legal declarations', tier: 'SUPPORTED', generationState: 'pending', reviewState: 'Draft' },
    ],
  },
  {
    id: 'del-4',
    name: 'Quality & HSE Plan',
    stageName: 'Drafting',
    department: 'HSE',
    contributingDepartments: ['HSE', 'Quality'],
    tiers: ['Preparation', 'Review', 'Approval'],
    sectionComplete: 2,
    sectionCount: 6,
    progress: 30,
    comments: 1,
    owedCorrections: 1,
    dependencies: ['Method statement'],
    eligibility: 'NOT_GENERATABLE',
    capability: 'quality-hse-plan',
    sections: [
      { ref: 's-6.1', type: 'quality_policy', title: '6.1 Quality policy', tier: 'SUPPORTED', generationState: 'complete', reviewState: 'Approved' },
      { ref: 's-6.2', type: 'hse_plan', title: '6.2 HSE plan', tier: 'PARTIAL', generationState: 'complete', reviewState: 'Returned' },
      { ref: 's-6.3', type: 'emergency_response', title: '6.3 Emergency response', tier: 'INSUFFICIENT', generationState: 'failed', reviewState: 'Draft' },
      { ref: 's-6.4', type: 'waste_management', title: '6.4 Waste management', tier: 'NOT_COMPUTED', generationState: 'pending', reviewState: 'Draft' },
      { ref: 's-6.5', type: 'training_plan', title: '6.5 Training plan', tier: 'PARTIAL', generationState: 'complete', reviewState: 'In review' },
      { ref: 's-6.6', type: 'legacy_annex', title: '6.6 Legacy annex', tier: 'INSUFFICIENT', generationState: 'complete', reviewState: 'Abandoned' },
    ],
  },
  {
    id: 'del-5',
    name: 'Past Performance Volume',
    stageName: 'Drafting',
    department: 'Business development',
    contributingDepartments: ['Business development'],
    tiers: ['Preparation', 'Review'],
    sectionComplete: 4,
    sectionCount: 4,
    progress: 100,
    comments: 0,
    owedCorrections: 0,
    dependencies: [],
    eligibility: 'GENERATABLE',
    capability: 'past-performance',
    // A run Drafting never reported back on, older than the six-hour window: shown as not running, Generate offered again.
    liveRun: { generationId: 'gen-old-1', startedAt: Date.now() - 8 * 3_600_000 },
    sections: [
      { ref: 's-7.1', type: 'reference_projects', title: '7.1 Reference projects', tier: 'SUPPORTED', generationState: 'complete', reviewState: 'Approved' },
      { ref: 's-7.2', type: 'client_testimonials', title: '7.2 Client testimonials', tier: 'SUPPORTED', generationState: 'complete', reviewState: 'Approved' },
    ],
  },
]

export const MOCK_GAPS: GapItem[] = [
  {
    id: 'G-102',
    summary: 'Missing bid security amount',
    type: 'Missing Value',
    location: 'Pricing',
    severity: 'High',
    detectionMethod: 'Extraction',
    linkedField: 'Bid Security Amount',
    status: 'Open',
    foundBy: 'ai_precheck',
    gapReport: { missingRoles: ['Bill of quantities'], unresolvedEntities: ['a referenced standard'], emptyCollections: ['Company history'], blocking: true },
    evidenceHistory: ['AI flagged empty value', 'Commercial queued review'],
  },
  {
    id: 'G-107',
    summary: 'Clause inconsistency on warranties',
    type: 'Inconsistency',
    location: 'Clause 7',
    severity: 'Med',
    detectionMethod: 'Consistency check',
    linkedSection: 'Legal / Warranty',
    linkedClarification: 'clr-2',
    status: 'Open',
    evidenceHistory: ['Compared RFP vs Addendum_04'],
  },
  {
    id: 'G-110',
    summary: 'Local content percentage missing',
    type: 'Missing Value',
    location: 'Special conditions',
    severity: 'Low',
    detectionMethod: 'Manual review',
    linkedField: 'Local content rules',
    status: 'In progress',
  },
  {
    id: 'G-111',
    summary: 'Reference library is empty for past-performance sections',
    type: 'Missing Input',
    location: 'Past Performance Volume',
    severity: 'Med',
    detectionMethod: 'AI generation',
    status: 'Open',
    foundBy: 'ai_generation',
    gapReport: { missingRoles: [], unresolvedEntities: [], emptyCollections: ['Reference library'], blocking: false },
  },
  {
    id: 'G-112',
    summary: 'Standards referenced in the specification could not be identified',
    type: 'Missing Input',
    location: 'Technical Specification',
    severity: 'Med',
    detectionMethod: 'AI pre-check',
    status: 'Open',
    foundBy: 'ai_precheck',
    gapReport: { missingRoles: [], unresolvedEntities: ['ISO 9001 clause reference', 'a local building code'], emptyCollections: [], blocking: false },
  },
  {
    id: 'G-113',
    summary: 'No pricing documents and no site survey for the commercial sections',
    type: 'Missing Input',
    location: 'Commercial Proposal',
    severity: 'High',
    detectionMethod: 'AI generation',
    status: 'Open',
    foundBy: 'ai_generation',
    gapReport: { missingRoles: ['Bill of quantities', 'Site survey'], unresolvedEntities: [], emptyCollections: ['Pricing history'], blocking: true },
  },
]

export const MOCK_CLARIFICATIONS: ClarificationItem[] = [
  {
    id: 'clr-1',
    question: 'Payment Terms Query',
    raisingDepartment: 'Commercial Team',
    round: 1,
    issuedDate: '2026-11-02',
    responseStatus: 'Sent',
  },
  {
    id: 'clr-2',
    question: 'Performance Bond Clarification',
    raisingDepartment: 'Commercial',
    round: 2,
    issuedDate: '2026-11-01',
    responseStatus: 'Pending',
    linkedGap: 'G-102',
  },
  {
    id: 'clr-3',
    question: 'Warranty Scope',
    raisingDepartment: 'Legal',
    round: 1,
    issuedDate: '2026-10-29',
    clientResponse: 'Warranty covers 24 months from PAC.',
    responseStatus: 'Responded',
    linkedGap: 'G-107',
  },
]

export const MOCK_DECISIONS: DecisionItem[] = [
  {
    id: 'dec-1',
    stage: 'Bid/No-Bid',
    decision: 'Bid Decision Approved',
    decider: 'Tender Director',
    rationale: 'Strategic Account',
    inputs: 'Risk pack v1, Commercial memo',
    timestamp: '2026-11-02T12:21:00Z',
    kind: 'Bid Decision',
  },
  {
    id: 'dec-2',
    stage: 'Qualification',
    decision: 'Workflow Changed',
    decider: 'Admin',
    rationale: 'Switched to Government Tender Review V5',
    inputs: 'Workflow catalogue',
    timestamp: '2026-10-28T10:02:00Z',
    kind: 'Workflow',
  },
]

export const MOCK_SUBMISSION: SubmissionRecord = {
  id: 'SUB-2026-0021',
  issuedBy: 'Tender Director',
  submittedAt: '2026-12-12T14:35:00Z',
  channel: 'Government Portal',
  deliverables: [
    { name: 'Technical Proposal.pdf', sha256: 'e29a44bc…', verified: true },
    { name: 'Commercial Proposal.xlsx', sha256: '91cd0af3…', verified: true },
    { name: 'Compliance Pack.zip', sha256: 'bb12aa09…', verified: true },
  ],
  externalInputs: ['Bank guarantee scan', 'POA letter'],
  outstandingGaps: 2,
  outstandingClarifications: 1,
  finalWorkflowState: 'Submission sealed',
}

export const MOCK_ACCESS: AccessGrant[] = [
  {
    id: 'acc-1',
    user: 'John Adams',
    level: 'Edit',
    grantor: 'Tender Director',
    reason: 'Package lead',
    expiresAt: '2026-12-31',
  },
  {
    id: 'acc-2',
    user: 'Mary Wilson',
    level: 'View',
    grantor: 'Tender Director',
    reason: 'Oversight',
    expiresAt: 'Never',
  },
  {
    id: 'acc-3',
    user: 'Legal Director',
    level: 'Approve',
    grantor: 'Tender Director',
    reason: 'Contractual approvals',
    expiresAt: 'Never',
  },
]

export const MOCK_ACTIVITY: ActivityItem[] = [
  {
    id: 'act-1',
    at: new Date(Date.now() - 15 * 60_000).toISOString(),
    actor: 'Automation',
    kind: 'AI Generation',
    summary: 'Generated KTI extraction',
    source: 'automation',
  },
  {
    id: 'act-2',
    at: new Date(Date.now() - 40 * 60_000).toISOString(),
    actor: 'Legal Team',
    kind: 'Correction',
    summary: 'Corrected liability clause',
    source: 'human',
  },
  {
    id: 'act-3',
    at: new Date(Date.now() - 105 * 60_000).toISOString(),
    actor: 'Tender Admin',
    kind: 'Upload',
    summary: 'Uploaded Addendum #4',
    source: 'human',
  },
  {
    id: 'act-4',
    at: new Date(Date.now() - 130 * 60_000).toISOString(),
    actor: 'Workflow Engine',
    kind: 'Approvals',
    summary: 'Started Review Workflow',
    source: 'automation',
  },
  {
    id: 'act-5',
    at: '2026-11-02T12:21:00Z',
    actor: 'Tender Director',
    kind: 'Decisions',
    summary: 'Bid Decision Approved',
    source: 'human',
  },
]
