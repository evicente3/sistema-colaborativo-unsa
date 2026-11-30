import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { mockListProjects } = vi.hoisted(() => ({
  mockListProjects: vi.fn(),
}))

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    listProjects: mockListProjects,
    createProject: vi.fn(),
    joinProject: vi.fn(),
  },
  getStoredUser: () => ({ id: 'u-ana', full_name: 'Ana Torres', email: 'ana@unsa.edu.pe', initials: 'AT' }),
}))

import { DashboardPage } from './DashboardPage'

describe('DashboardPage', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    mockListProjects.mockReset()
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('shows the empty state and combined prompt when the user has no projects', async () => {
    mockListProjects.mockResolvedValueOnce([])

    await act(async () => {
      root.render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain('Aún no perteneces a ningún proyecto')
    expect(container.textContent).toContain('Crear un proyecto')
    expect(container.textContent).toContain('Unirse a un proyecto')
  })

  it('renders the list of projects when projects exist', async () => {
    mockListProjects.mockResolvedValueOnce([
      { id: 'proj-1', name: 'Proyecto Alfa', invite_code: 'SOEA-1111', created_at: '2026-11-26T00:00:00Z' },
      { id: 'proj-2', name: 'Grupo Cálculo', invite_code: 'SOEA-2222', created_at: '2026-11-25T00:00:00Z' },
    ])

    await act(async () => {
      root.render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain('Proyecto Alfa')
    expect(container.textContent).toContain('Grupo Cálculo')
  })

  it('shows an error alert when loading projects fails', async () => {
    mockListProjects.mockRejectedValueOnce(new Error('Network error'))

    await act(async () => {
      root.render(
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>,
      )
    })

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudieron cargar tus proyectos',
    )
  })
})
