// The composition root's repository, with per-test overrides. Kept apart from harness.tsx, which
// imports App (and so the mocked composition module): the mock factory imports only this file.
import type { TenderRepository } from '../../src/domain/repositories/tender-repository'

/**
 * Per-test overrides of the composition root's repository. Each test file mocks
 * app/providers/composition with `withOverrides` so a test can swap one repository method.
 */
export const overrides: { repo: Partial<TenderRepository>; real?: TenderRepository } = { repo: {} }

/** The composition module with its repository proxied through `overrides.repo`. */
export function withOverrides<M extends { tenderRepository: TenderRepository; tenderServices: { repository: TenderRepository } }>(real: M): M {
  overrides.real = real.tenderRepository
  const repository = new Proxy(real.tenderRepository, {
    get: (target, key: keyof TenderRepository) => overrides.repo[key] ?? target[key],
  })
  return { ...real, tenderRepository: repository, tenderServices: { ...real.tenderServices, repository } }
}
