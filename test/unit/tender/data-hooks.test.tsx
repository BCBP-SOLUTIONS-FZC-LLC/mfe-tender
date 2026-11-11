// TenderServicesProvider, the data hooks' load-failure and edit paths, and App's user label.
import { StrictMode, type ReactNode } from 'react'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import App from '../../../src/App'
import type { TenderRepository } from '../../../src/domain/repositories/tender-repository'
import {
  useEditableList,
  useIntakePackages,
  useTenderDetail,
  useTenderList,
} from '../../../src/presentation/features/tender/useTenderData'
import { TenderServicesProvider, useTenderRepository } from '../../../src/presentation/features/tender/services'
import { startPlatform } from '../../fixtures/platform'
import { serviceUnavailable } from '../../fixtures/problem'
import { fakeRepository, recordingTelemetry } from '../../fixtures/workspace-pages'

function wrapperFor(repository: TenderRepository, { strict = false, telemetry = recordingTelemetry() } = {}) {
  return function Wrapper({ children }: { children: ReactNode }) {
    const tree = (
      <MemoryRouter>
        <TenderServicesProvider services={{ repository, telemetry }}>{children}</TenderServicesProvider>
      </MemoryRouter>
    )
    return strict ? <StrictMode>{tree}</StrictMode> : tree
  }
}

describe('TenderServicesProvider', () => {
  it('names the missing provider when a hook runs outside app/routes', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useTenderRepository())).toThrow(/TenderServicesProvider is missing/)
    quiet.mockRestore()
  })
})

describe('data hooks', () => {
  it('reports a problem load as failed and logs it once, even when effects run twice', async () => {
    const platform = startPlatform()
    const error = serviceUnavailable()
    const repository = fakeRepository({
      listTenders: () => {
        throw error
      },
    })
    const { result } = renderHook(() => useTenderList(), { wrapper: wrapperFor(repository, { strict: true }) })
    await waitFor(() => expect(result.current.failed).toBe(true))
    expect(result.current.error).toBe(error)
    expect(result.current.loading).toBe(false)
    expect(platform.logs.filter((l) => l.body === 'tender data failed to load')).toHaveLength(1)
  })

  it('reports each load to telemetry: success for rows, error for a fault, under its resource', async () => {
    const telemetry = recordingTelemetry()
    const ok = renderHook(() => useTenderList(), { wrapper: wrapperFor(fakeRepository(), { telemetry }) })
    await waitFor(() => expect(ok.result.current.tenders.length).toBeGreaterThan(0))
    expect(telemetry.loadFinished).toHaveBeenCalledWith('tender_list', 'success')

    const failing = fakeRepository({
      getTender: () => {
        throw serviceUnavailable()
      },
    })
    const bad = renderHook(() => useTenderDetail('tnd-1001'), { wrapper: wrapperFor(failing, { telemetry }) })
    await waitFor(() => expect(bad.result.current.failed).toBe(true))
    expect(telemetry.loadFinished).toHaveBeenCalledWith('tender_detail', 'error')

    const intake = renderHook(() => useIntakePackages(), { wrapper: wrapperFor(fakeRepository(), { telemetry }) })
    await waitFor(() => expect(intake.result.current.packages).toBeDefined())
    expect(telemetry.loadFinished).toHaveBeenCalledWith('intake', 'success')
  })

  it('applies a saved patch to the tender it names, and leaves the others', async () => {
    const patches = { 'tnd-1002': { stageName: 'Patched stage' } }
    const repository = fakeRepository({ readPatches: () => patches })
    const { result } = renderHook(() => useTenderList(), { wrapper: wrapperFor(repository) })
    await waitFor(() => expect(result.current.tenders.length).toBeGreaterThan(1))
    expect(result.current.tenders.find((t) => t.id === 'tnd-1002')?.stageName).toBe('Patched stage')
    expect(result.current.tenders.find((t) => t.id === 'tnd-1001')?.stageName).not.toBe('Patched stage')
  })

  it('loads intake packages and a missing tender', async () => {
    const repository = fakeRepository()
    const intake = renderHook(() => useIntakePackages(), { wrapper: wrapperFor(repository) })
    await waitFor(() => expect(intake.result.current.packages?.length).toBeGreaterThan(0))
    const detail = renderHook(() => useTenderDetail('tnd-none'), { wrapper: wrapperFor(repository) })
    await waitFor(() => expect(detail.result.current.missing).toBe(true))
    expect(detail.result.current.tender).toBeUndefined()
  })

  it('keys an editable list without a tender id by the key alone, and edits before the load lands', async () => {
    const saveRows = vi.fn()
    const repository = fakeRepository({ saveRows })
    const { result } = renderHook(() => useEditableList<string>('notes', () => ['a', 'b']), {
      wrapper: wrapperFor(repository),
    })
    act(() => result.current[1]((prev) => [...prev, 'early']))
    expect(saveRows).toHaveBeenCalledWith('notes', ['early'])
    expect(result.current[0]).toEqual(['early'])
    act(() => result.current[1](['replaced']))
    expect(saveRows).toHaveBeenLastCalledWith('notes', ['replaced'])
  })

  it('stays empty when the load settles with no rows', async () => {
    const repository = fakeRepository()
    const load = vi.fn(() => null as unknown as readonly string[])
    const { result } = renderHook(() => useEditableList<string>('empty', load), { wrapper: wrapperFor(repository) })
    await waitFor(() => expect(load).toHaveBeenCalled())
    await act(async () => {})
    expect(result.current[0]).toEqual([])
  })
})

describe('App user label', () => {
  it('falls back to the signed-in name when the user has no email', async () => {
    startPlatform({ user: { sub: 'u-9', name: 'Named Person' } })
    render(
      <MemoryRouter basename="/t/demo" initialEntries={['/t/demo/tenders']}>
        <Routes>
          <Route path="/tenders/*" element={<App />} />
        </Routes>
      </MemoryRouter>,
    )
    expect((await screen.findAllByText(/Named Person/)).length).toBeGreaterThan(0)
  })
})
