import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { mockGetStoredUser } = vi.hoisted(() => ({
  mockGetStoredUser: vi.fn(),
}))

vi.mock('./lib/apiClient', () => ({
  apiClient: {
    listUsers: vi.fn().mockResolvedValue([]),
    listProjects: vi.fn().mockResolvedValue([]),
    getProject: vi.fn().mockResolvedValue(null),
  },
  getStoredUser: mockGetStoredUser,
  setStoredUser: vi.fn(),
  subscribeAuth: vi.fn(() => () => {}),
}))

import { AppRoutes } from './App'

describe('AppRoutes auth guard', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    mockGetStoredUser.mockReset()
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('redirects an unauthenticated user from /dashboard to /login', async () => {
    mockGetStoredUser.mockReturnValue(null)

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain('Ingresar con cuenta local')
  })

  it('renders dashboard for an authenticated user', async () => {
    mockGetStoredUser.mockReturnValue({
      id: 'u-ana',
      full_name: 'Ana Torres',
      email: 'ana@unsa.edu.pe',
      initials: 'AT',
    })

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>,
      )
    })

    expect(container.querySelector('[data-testid="dashboard-page"]')).not.toBeNull()
    expect(container.textContent).toContain('ana@unsa.edu.pe')
  })
})
