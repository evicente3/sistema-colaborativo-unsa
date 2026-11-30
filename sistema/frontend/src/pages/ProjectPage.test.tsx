import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { mockGetProject } = vi.hoisted(() => ({
  mockGetProject: vi.fn(),
}))

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    getProject: mockGetProject,
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    closeProject: vi.fn(),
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
})
