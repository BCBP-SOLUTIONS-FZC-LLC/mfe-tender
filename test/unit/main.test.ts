import { describe, expect, it, vi } from 'vitest'

const render = vi.fn()
const createRoot = vi.fn(() => ({ render }))

vi.mock('react-dom/client', () => ({
  createRoot,
}))

vi.mock('../../src/App', () => ({
  default: function MockApp() {
    return null
  },
}))

describe('main', () => {
  it('applies the stored theme and mounts #app', async () => {
    document.body.innerHTML = '<div id="app"></div>'
    localStorage.setItem('bcbp.appTheme', 'dark')
    await import('../../src/main')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(createRoot).toHaveBeenCalledWith(document.getElementById('app'))
    expect(render).toHaveBeenCalled()
  }, 15_000)

  it('throws when #app is missing', async () => {
    vi.resetModules()
    vi.doMock('react-dom/client', () => ({
      createRoot,
    }))
    vi.doMock('../../src/App', () => ({
      default: function MockApp() {
        return null
      },
    }))
    document.body.innerHTML = ''
    await expect(import('../../src/main')).rejects.toThrow('Root element #app not found')
  }, 15_000)
})
