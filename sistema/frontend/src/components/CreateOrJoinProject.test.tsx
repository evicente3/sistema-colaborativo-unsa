import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { mockCreateProject, mockJoinProject } = vi.hoisted(() => ({
  mockCreateProject: vi.fn(),
  mockJoinProject: vi.fn(),
}))

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    createProject: mockCreateProject,
    joinProject: mockJoinProject,
  },
  getStoredUser: () => ({ id: 'u-ana', full_name: 'Ana Torres', email: 'ana@unsa.edu.pe', initials: 'AT' }),
}))

import { CreateOrJoinProject } from './CreateOrJoinProject'

describe('CreateOrJoinProject', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    mockCreateProject.mockReset()
    mockJoinProject.mockReset()
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('rejects empty project name before calling API', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <CreateOrJoinProject />
        </MemoryRouter>,
      )
    })

    const form = container.querySelectorAll('form')[0]!
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockCreateProject).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      'Ingresa un nombre para el proyecto',
    )
  })

  it('creates a project and navigates to it', async () => {
    mockCreateProject.mockResolvedValueOnce({
      id: 'proj-new',
      name: 'Nuevo proyecto',
      invite_code: 'SOEA-9999',
      created_at: '2026-11-30T00:00:00Z',
    })

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/dashboard" element={<CreateOrJoinProject />} />
            <Route path="/projects/:projectId" element={<div data-testid="dest">Proyecto</div>} />
          </Routes>
        </MemoryRouter>,
      )
    })

    const input = container.querySelector('#projectName') as HTMLInputElement
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(input, 'Nuevo proyecto')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })

    const form = container.querySelectorAll('form')[0]!
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockCreateProject).toHaveBeenCalledWith({ name: 'Nuevo proyecto', userId: 'u-ana' })
    expect(container.querySelector('[data-testid="dest"]')).not.toBeNull()
  })

  it('joins a project by invite code and shows feedback when already member', async () => {
    mockJoinProject.mockResolvedValueOnce({ status: 'already_member', project_id: 'volunteer' })

    await act(async () => {
      root.render(
        <MemoryRouter>
          <CreateOrJoinProject />
        </MemoryRouter>,
      )
    })

    const input = container.querySelector('#inviteCode') as HTMLInputElement
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(input, 'SOEA-24NV')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })

    const form = container.querySelectorAll('form')[1]!
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockJoinProject).toHaveBeenCalledWith({ inviteCode: 'SOEA-24NV', userId: 'u-ana' })
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Ya eres miembro')
  })
})
