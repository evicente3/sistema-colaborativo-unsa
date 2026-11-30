import type { DomainTask } from '../domain/tasks'

export const isDemoMode =
  import.meta.env.VITE_DEMO_MODE === 'true' && import.meta.env.MODE !== 'test'

const DEMO_SESSION_KEY = 'soea_demo_signed_in'

export function isDemoSignedIn(): boolean {
  if (!isDemoMode || typeof window === 'undefined') return false
  return window.localStorage.getItem(DEMO_SESSION_KEY) === '1'
}

export function setDemoSignedIn(signedIn: boolean): void {
  if (typeof window === 'undefined') return
  if (signedIn) {
    window.localStorage.setItem(DEMO_SESSION_KEY, '1')
  } else {
    window.localStorage.removeItem(DEMO_SESSION_KEY)
  }
  window.dispatchEvent(new Event('soea-demo-auth'))
}

export const DEMO_PROJECTS = [
  {
    id: 'volunteer',
    name: 'Jornada de voluntariado',
    invite_code: 'SOEA-24NV',
    created_at: '2026-11-20T10:00:00Z',
  },
  {
    id: 'garden',
    name: 'Huerto comunitario',
    invite_code: 'SOEA-88HU',
    created_at: '2026-11-18T10:00:00Z',
  },
]

export const DEMO_MEMBERS = [
  {
    user_id: 'u-ana',
    email: 'ana@unsa.edu.pe',
    full_name: 'Ana Torres',
    avatar_url: null,
    joined_at: '2026-11-20T10:00:00Z',
  },
  {
    user_id: 'u-diego',
    email: 'diego@unsa.edu.pe',
    full_name: 'Diego Ruiz',
    avatar_url: null,
    joined_at: '2026-11-20T10:05:00Z',
  },
  {
    user_id: 'u-lucia',
    email: 'lucia@unsa.edu.pe',
    full_name: 'Lucía Vega',
    avatar_url: null,
    joined_at: '2026-11-20T10:10:00Z',
  },
  {
    user_id: 'u-mateo',
    email: 'mateo@unsa.edu.pe',
    full_name: 'Mateo León',
    avatar_url: null,
    joined_at: '2026-11-20T10:15:00Z',
  },
]

export const DEMO_TASKS: Record<string, DomainTask[]> = {
  volunteer: [
    {
      id: 'objective',
      title: 'Definir el objetivo',
      owner: 'Ana Torres',
      initials: 'AT',
      startDate: '2026-11-20',
      dueDate: '2026-11-22',
      status: 'Hechas',
      predecessors: [],
      note: '',
    },
    {
      id: 'team',
      title: 'Reunir al equipo',
      owner: 'Diego Ruiz',
      initials: 'DR',
      startDate: '2026-11-21',
      dueDate: '2026-11-23',
      status: 'Hechas',
      predecessors: [],
      note: '',
    },
    {
      id: 'confirm-space',
      title: 'Confirmar el espacio',
      owner: 'Ana Torres',
      initials: 'AT',
      startDate: '2026-11-22',
      dueDate: '2026-11-24',
      status: 'En curso',
      predecessors: [],
      note: 'El espacio todavía no ha confirmado disponibilidad.',
    },
    {
      id: 'contact-volunteers',
      title: 'Contactar a voluntarios',
      owner: 'Diego Ruiz',
      initials: 'DR',
      startDate: '2026-11-24',
      dueDate: '2026-11-30',
      status: 'En curso',
      predecessors: [],
      note: 'Esperando lista final de participantes.',
    },
    {
      id: 'materials',
      title: 'Preparar lista de materiales',
      owner: 'Lucía Vega',
      initials: 'LV',
      startDate: '2026-11-25',
      dueDate: '2026-12-03',
      status: 'Por hacer',
      predecessors: [],
      note: '',
    },
    {
      id: 'shifts',
      title: 'Organizar los turnos',
      owner: 'Mateo León',
      initials: 'ML',
      startDate: '2026-11-27',
      dueDate: '2026-12-05',
      status: 'Por hacer',
      predecessors: [],
      note: '',
    },
    {
      id: 'publish-call',
      title: 'Publicar la convocatoria',
      owner: 'Lucía Vega',
      initials: 'LV',
      startDate: '2026-11-25',
      dueDate: '2026-12-04',
      status: 'Bloqueadas',
      predecessors: ['confirm-space'],
      note: '',
    },
    {
      id: 'setup',
      title: 'Planificar el montaje',
      owner: 'Mateo León',
      initials: 'ML',
      startDate: '2026-11-26',
      dueDate: '2026-12-06',
      status: 'Bloqueadas',
      predecessors: ['confirm-space'],
      note: '',
    },
  ],
  garden: [
    {
      id: 'g-1',
      title: 'Definir el espacio',
      owner: 'Ana Torres',
      initials: 'AT',
      startDate: '2026-11-20',
      dueDate: '2026-11-25',
      status: 'Hechas',
      predecessors: [],
      note: '',
    },
    {
      id: 'g-2',
      title: 'Comprar herramientas',
      owner: 'Diego Ruiz',
      initials: 'DR',
      startDate: '2026-11-26',
      dueDate: '2026-12-05',
      status: 'Por hacer',
      predecessors: [],
      note: '',
    },
  ],
}
