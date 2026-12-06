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

    const dialog = container.querySelector('[aria-label="Vista previa de delegación automática"]')
    expect(dialog?.textContent).toContain('Vista previa de delegación automática')

    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Guardar cambios'),
    )
    await act(async () => {
      confirmBtn?.click()
    })

    expect(mockDelegateProject).toHaveBeenCalledTimes(1)
  })

  it('allows coordinator to cancel HLFET live preview without calling the server', async () => {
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
          durationDays: 3,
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

    expect(container.textContent).toContain('Tu rol: Coordinador')
    expect(container.textContent).toContain('3d')

    const delegateBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Delegar automáticamente'),
    )
    await act(async () => {
      delegateBtn?.click()
    })

    expect(container.textContent).toContain('Vista previa de delegación automática')

    const cancelBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Cancelar',
    )
    await act(async () => {
      cancelBtn?.click()
    })

    expect(container.textContent).not.toContain('Vista previa de delegación automática')
    expect(mockDelegateProject).not.toHaveBeenCalled()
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

    expect(container.textContent).toContain('Tu rol: Miembro')
    expect(container.textContent).toContain('Coordinador')
    expect(container.textContent).not.toContain('Invitar')
    expect(container.textContent).not.toContain('Cerrar proyecto')
    expect(container.textContent).not.toContain('Delegar automáticamente')
    expect(container.textContent).not.toContain('Nueva tarea')
    expect(container.textContent).not.toContain('Añadir tarea')
  })

  it('disables status select for non-owner members and blocked tasks', async () => {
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
      tasks: [
        {
          id: 't-1',
          title: 'Tarea de Ana',
          owner: 'Ana Quispe',
          initials: 'AQ',
          startDate: '2026-11-25',
          dueDate: '2026-11-28',
          durationDays: 2,
          status: 'Por hacer',
          predecessors: [],
          note: '',
        },
        {
          id: 't-2',
          title: 'Tarea de Luis',
          owner: 'Luis Gómez',
          initials: 'LG',
          startDate: '2026-11-25',
          dueDate: '2026-11-29',
          durationDays: 4,
          status: 'En curso',
          predecessors: [],
          note: '',
        },
        {
          id: 't-3',
          title: 'Tarea bloqueada de Luis',
          owner: 'Luis Gómez',
          initials: 'LG',
          startDate: '2026-11-26',
          dueDate: '2026-11-30',
          durationDays: 1,
          status: 'Por hacer',
          predecessors: ['t-1'],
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

    const anaSelect = container.querySelector(
      'select[aria-label="Cambiar estado de Tarea de Ana"]',
    ) as HTMLSelectElement | null
    const luisSelect = container.querySelector(
      'select[aria-label="Cambiar estado de Tarea de Luis"]',
    ) as HTMLSelectElement | null
    const blockedSelect = container.querySelector(
      'select[aria-label="Cambiar estado de Tarea bloqueada de Luis"]',
    ) as HTMLSelectElement | null

    expect(anaSelect?.disabled).toBe(true)
    expect(luisSelect?.disabled).toBe(false)
    expect(blockedSelect?.disabled).toBe(true)
    expect(blockedSelect?.value).toBe('Bloqueadas')
  })

  it('shows effort days and incomplete warning in CloseProjectDrawer for coordinator', async () => {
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
          durationDays: 5,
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

    const closeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Cerrar proyecto'),
    )
    await act(async () => {
      closeBtn?.click()
    })

    const drawer = container.querySelector('aside[aria-label="Cerrar proyecto y resumen de aportes"]')
    expect(drawer?.textContent).toContain('Resumen transparente de carga y cumplimiento del equipo')
    expect(drawer?.textContent).toContain('El progreso es menor al 100%')
    expect(drawer?.textContent).toContain('1 · 5d')
    expect(drawer?.textContent).toContain('0 · 0d')
    expect(
      Array.from(drawer?.querySelectorAll('button') ?? []).some((b) =>
        b.textContent?.includes('Cerrar proyecto'),
      ),
    ).toBe(true)
  })

  it('renders Sin asignar on unassigned cards and defaults Responsible selector to Sin asignar', async () => {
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
          id: 't-unassigned',
          title: 'Revisar bibliografía',
          assignee_id: null,
          owner: 'Sin asignar',
          initials: '—',
          startDate: '2026-11-25',
          dueDate: '2026-11-28',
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

    expect(container.textContent).toContain('Revisar bibliografía')
    expect(container.textContent).toContain('Sin asignar')

    const newTaskBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nueva tarea'),
    )
    await act(async () => {
      newTaskBtn?.click()
    })

    const ownerSelect = container.querySelector('#task-owner') as HTMLSelectElement | null
    expect(ownerSelect).toBeTruthy()
    expect(ownerSelect?.value).toBe('__AUTO__')
    expect(ownerSelect?.options[0]?.textContent).toBe('Automático (Óptimo)')
    expect(ownerSelect?.options[1]?.textContent).toBe('Sin asignar')
  })

  it('shows resolved member name on previously unassigned card during HLFET preview', async () => {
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
          id: 't-unassigned',
          title: 'Revisar bibliografía',
          assignee_id: null,
          owner: 'Sin asignar',
          initials: '—',
          startDate: '2026-11-25',
          dueDate: '2026-11-28',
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
    await act(async () => {
      delegateBtn?.click()
    })

    const card = container.querySelector('article.task-card')
    expect(card?.textContent).toContain('Ana Quispe')
    expect(card?.textContent).not.toContain('Sin asignar')
  })
})
