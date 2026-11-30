import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const { mockListUsers, mockSetStoredUser } = vi.hoisted(() => ({
  mockListUsers: vi.fn(),
  mockSetStoredUser: vi.fn(),
}))

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    listUsers: mockListUsers,
  },
  setStoredUser: mockSetStoredUser,
}))

import { LoginPage } from './LoginPage'

describe('LoginPage', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    mockListUsers.mockReset()
    mockSetStoredUser.mockReset()
    mockListUsers.mockResolvedValue([
      { id: 'u-ana', full_name: 'Ana Torres', email: 'ana@unsa.edu.pe', initials: 'AT' },
    ])
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('renders the Spanish sign-in button and local user selector', async () => {
    await act(async () => {
      root.render(<LoginPage />)
    })

    const button = container.querySelector('button')
    expect(button?.textContent).toContain('Iniciar sesión con Google')
    expect(container.querySelector('#local-user-select')).not.toBeNull()
  })

  it('stores the selected local user on sign-in click', async () => {
    await act(async () => {
      root.render(<LoginPage />)
    })

    const button = container.querySelector('button')!
    await act(async () => {
      button.click()
    })

    expect(mockSetStoredUser).toHaveBeenCalledWith({
      id: 'u-ana',
      full_name: 'Ana Torres',
      email: 'ana@unsa.edu.pe',
      initials: 'AT',
    })
  })
})
