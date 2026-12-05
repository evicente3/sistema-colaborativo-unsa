import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { mockGetProject, mockGetStoredUser, mockDelegateProject } = vi.hoisted(() => ({
  mockGetProject: vi.fn(),
  mockGetStoredUser: vi.fn(),
  mockDelegateProject: vi.fn(),
}))

vi.mock('../lib/apiClient', () => ({
  getStoredUser: mockGetStoredUser,
  apiClient: {
    getProject: mockGetProject,
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    closeProject: vi.fn(),
    delegateProject: mockDelegateProject,
  },
}))

import { ProjectPage } from './ProjectPage'

describe('ProjectPage', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    mockGetProject.mockReset()
    mockGetStoredUser.mockReset()
    mockDelegateProject.mockReset()
    mockGetStoredUser.mockReturnValue({
      id: 'user-1',
      full_name: 'Ana Quispe',
      email: 'ana@unsa.edu.pe',
      initials: 'AQ',
    })
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('renders project name, invite code, members, and tasks', async () => {
    mockGetProject.mockResolvedValueOnce({
      project: {
        id: 'proj-1',
        name: 'Tesis UNSA',
        invite_code: 'SOEA-24NV',
        status: 'En curso',
        created_at: '2026-11-26T00:00:00Z',
      },
      members: [
        {
          user_id: 'user-1',
          email: 'ana@unsa.edu.pe',
          full_name: 'Ana Quispe',
          avatar_url: null,
          joined_at: '2026-11-26T00:00:00Z',
        },
        {
          user_id: 'user-2',
          email: 'luis@unsa.edu.pe',
          full_name: null,
          avatar_url: null,
          joined_at: '2026-11-26T01:00:00Z',
        },
      ],
      tasks: [
        {
          id: 't-1',
          title: 'Revisar esquema',
          owner: 'Ana Quispe',
          initials: 'AQ',
          startDate: '2026-11-25',
          dueDate: '2026-11-28',
          status: 'Por hacer',
          predecessors: [],
          note: '',
        },
      ],
    })

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:projectId" element={<ProjectPage />} />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.querySelector('h1')?.textContent).toBe('Tesis UNSA')
    expect(container.textContent).toContain('SOEA-24NV')
    expect(container.textContent).toContain('Ana Quispe')
    expect(container.textContent).toContain('luis@unsa.edu.pe')
    expect(container.textContent).toContain('Revisar esquema')
  })

  it('shows an error message when loading project fails', async () => {
    mockGetProject.mockRejectedValueOnce(new Error('Network error'))

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:projectId" element={<ProjectPage />} />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudo cargar el proyecto',
    )
  })

  it('shows a not-found message when project does not exist', async () => {
    mockGetProject.mockResolvedValueOnce(null)

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/projects/missing']}>
          <Routes>
            <Route path="/projects/:projectId" element={<ProjectPage />} />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).toContain('Proyecto no encontrado')
  })

  it('allows coordinator to preview and confirm automatic HLFET delegation', async () => {
    mockGetProject.mockResolvedValueOnce({
      project: {
        id: 'proj-1',
        name: 'Tesis UNSA',
        invite_code: 'SOEA-24NV',
        status: 'En curso',
        created_at: '2026-11-26T00:00:00Z',
      },
      members: [
        {
          user_id: 'user-1',
          email: 'ana@unsa.edu.pe',
          full_name: 'Ana Quispe',
          avatar_url: null,
          role: 'coordinator',
          joined_at: '2026-11-26T00:00:00Z',
        },
      ],
      tasks: [
        {
          id: 't-1',
          title: 'Revisar esquema',
          owner: 'Ana Quispe',
          initials: 'AQ',
          startDate: '2026-11-25',
          dueDate: '2026-11-28',
          durationDays: 2,
          status: 'Por hacer',
          predecessors: [],
          note: '',
        },
      ],
    })
    mockDelegateProject.mockResolvedValueOnce({
      tasks: [
        {
          id: 't-1',
          title: 'Revisar esquema',
          owner: 'Ana Quispe',
          initials: 'AQ',
          startDate: '2026-12-04',
          dueDate: '2026-12-05',
          durationDays: 2,
          status: 'Por hacer',
          predecessors: [],
          note: '',
        },
      ],
    })

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:projectId" element={<ProjectPage />} />
          </Routes>
        </MemoryRouter>,
      )
    })

    const delegateBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Delegar automáticamente'),
    )
    expect(delegateBtn).toBeTruthy()

    await act(async () => {
      delegateBtn?.click()
    })

    const dialog = container.querySelector('[role="dialog"]')
    expect(dialog?.textContent).toContain('Confirmar delegación automática')

    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirmar delegación'),
    )
    await act(async () => {
      confirmBtn?.click()
    })

    expect(mockDelegateProject).toHaveBeenCalledTimes(1)
  })

  it('hides coordinator-only actions for regular members', async () => {
    mockGetStoredUser.mockReturnValue({
      id: 'user-2',
      full_name: 'Luis Gómez',
      email: 'luis@unsa.edu.pe',
      initials: 'LG',
    })
    mockGetProject.mockResolvedValueOnce({
      project: {
        id: 'proj-1',
        name: 'Tesis UNSA',
        invite_code: 'SOEA-24NV',
        status: 'En curso',
        created_at: '2026-11-26T00:00:00Z',
      },
      members: [
        {
          user_id: 'user-1',
          email: 'ana@unsa.edu.pe',
          full_name: 'Ana Quispe',
          avatar_url: null,
          role: 'coordinator',
          joined_at: '2026-11-26T00:00:00Z',
        },
        {
          user_id: 'user-2',
          email: 'luis@unsa.edu.pe',
          full_name: 'Luis Gómez',
          avatar_url: null,
          role: 'member',
          joined_at: '2026-11-26T01:00:00Z',
        },
      ],
      tasks: [],
    })

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/projects/proj-1']}>
          <Routes>
            <Route path="/projects/:projectId" element={<ProjectPage />} />
          </Routes>
        </MemoryRouter>,
      )
    })

    expect(container.textContent).not.toContain('Delegar automáticamente')
    expect(container.textContent).not.toContain('Nueva tarea')
    expect(container.textContent).not.toContain('Añadir tarea')
  })
})
