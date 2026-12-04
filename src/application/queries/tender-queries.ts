import type { IntakeItem, StageWorkflow } from '../../domain/entities/tender'
import type { TenderRepository } from '../../domain/repositories/tender-repository'

const INTAKE_KEY = 'intake.packages'

export function listTenders(repo: TenderRepository) {
  return repo.listTenders()
}

export function getTender(repo: TenderRepository, id: string) {
  return repo.getTender(id)
}

/** A fresh copy so an edit cannot change the fixture row. */
export function listIntake(repo: TenderRepository) {
  return repo.listIntake().map((item) => ({ ...item }))
}

export function loadStoredIntake(repo: TenderRepository): IntakeItem[] | undefined {
  return repo.readRows<IntakeItem>(INTAKE_KEY)
}

export function storeIntake(repo: TenderRepository, rows: readonly IntakeItem[]): void {
  repo.saveRows(INTAKE_KEY, rows)
}

export function listClarifications(repo: TenderRepository) {
  return repo.clarifications().map((row) => ({ ...row }))
}

export function listDocuments(repo: TenderRepository) {
  return repo.documents().map((doc) => ({ ...doc }))
}

export function listKtiFields(repo: TenderRepository) {
  return repo.ktiFields().map((field) => ({ ...field }))
}

export function listGrants(repo: TenderRepository) {
  return repo.grants().map((grant) => ({ ...grant }))
}

export function listStages(repo: TenderRepository) {
  return repo.stages().map((stage) => ({
    ...stage,
    assignees: [...stage.assignees],
    // A row saved before Stages carried their runs has none.
    runs: [...((stage as { runs?: StageWorkflow['runs'] }).runs ?? [])],
  }))
}

export function listDeliverables(repo: TenderRepository) {
  return repo.deliverables().map((item) => ({ ...item, dependencies: [...item.dependencies] }))
}

export function listDecisions(repo: TenderRepository) {
  return repo.decisions().map((row) => ({ ...row }))
}

export function listGaps(repo: TenderRepository) {
  return repo.gaps().map((gap) => ({ ...gap }))
}

export function listRisks(repo: TenderRepository) {
  return repo.risks()
}

export function getSubmission(repo: TenderRepository) {
  return repo.submission()
}

export function listActivity(repo: TenderRepository) {
  return repo.activity()
}
