import type { DomainTask } from '../domain/tasks'

export interface LocalUser {
  id: string
  full_name: string
  email: string
  initials: string
}

export interface ProjectSummary {
  id: string
  name: string
  goal?: string
  invite_code: string
  status?: 'En curso' | 'Completado'
  created_at: string
}

export type MemberRole = 'coordinator' | 'member'

export interface ProjectMember {
  user_id: string
  email: string | null
  full_name: string | null
  avatar_url: string | null
  role?: MemberRole
  joined_at: string
}

export interface ProjectBundle {
  project: ProjectSummary
  members: ProjectMember[]
  tasks: DomainTask[]
}

export type JoinProjectResult = {
  status: 'joined' | 'already_member' | 'not_found'
  project_id: string | null
}

const SESSION_KEY = 'soea_local_user'
const AUTH_EVENT = 'soea-local-auth'

export function getStoredUser(): LocalUser | null {
  if (typeof window === 'undefined' || !window.localStorage) return null
  const raw = window.localStorage.getItem(SESSION_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as LocalUser
  } catch {
    return null
  }
}

export function setStoredUser(user: LocalUser | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  if (user) {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(user))
  } else {
    window.localStorage.removeItem(SESSION_KEY)
  }
  window.dispatchEvent(new Event(AUTH_EVENT))
}

export function subscribeAuth(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(AUTH_EVENT, listener)
  return () => window.removeEventListener(AUTH_EVENT, listener)
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error || `HTTP ${response.status}`)
  }
  return (await response.json()) as T
}

export const apiClient = {
  listUsers: () => requestJson<LocalUser[]>('/api/users'),

  listProjects: (userId: string) =>
    requestJson<ProjectSummary[]>(`/api/projects?userId=${encodeURIComponent(userId)}`),

  createProject: (input: { name: string; goal?: string; userId: string }) =>
    requestJson<ProjectSummary>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  joinProject: (input: { inviteCode: string; userId: string }) =>
    requestJson<JoinProjectResult>('/api/projects/join', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getProject: async (projectId: string, userId?: string): Promise<ProjectBundle | null> => {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : ''
    const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}${query}`)
    if (response.status === 404 || response.status === 403) return null
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return (await response.json()) as ProjectBundle
  },

  closeProject: (projectId: string) =>
    requestJson<ProjectSummary>(`/api/projects/${encodeURIComponent(projectId)}/close`, {
      method: 'POST',
    }),

  createTask: (projectId: string, draft: Omit<DomainTask, 'id'>) =>
    requestJson<{ tasks: DomainTask[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/tasks`,
      {
        method: 'POST',
        body: JSON.stringify({ ...draft, userId: getStoredUser()?.id ?? '' }),
      },
    ),

  updateTask: (taskId: string, patch: Partial<DomainTask>) =>
    requestJson<{ tasks: DomainTask[] }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...patch, userId: getStoredUser()?.id ?? '' }),
    }),

  deleteTask: (taskId: string) =>
    requestJson<{ tasks: DomainTask[] }>(
      `/api/tasks/${encodeURIComponent(taskId)}?userId=${encodeURIComponent(getStoredUser()?.id ?? '')}`,
      {
        method: 'DELETE',
      },
    ),

  delegateProject: (
    projectId: string,
    assignments: Array<{ taskId: string; owner: string; startDate: string; dueDate: string }>,
  ) =>
    requestJson<{ tasks: DomainTask[] }>(
      `/api/projects/${encodeURIComponent(projectId)}/delegate`,
      {
        method: 'POST',
        body: JSON.stringify({ userId: getStoredUser()?.id ?? '', assignments }),
      },
    ),
}
