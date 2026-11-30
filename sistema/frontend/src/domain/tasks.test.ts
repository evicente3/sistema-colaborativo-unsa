import { describe, expect, it } from 'vitest'
import {
  buildProjectAlerts,
  computeCriticalPathIds,
  normalizeTasks,
  validateTaskDates,
  wouldCreateCycle,
  type DomainTask,
} from './tasks'

const makeTask = (overrides: Partial<DomainTask> & { id: string }): DomainTask => ({
  title: overrides.id,
  owner: 'Ana Torres',
  initials: 'AT',
  startDate: '2026-11-22',
  dueDate: '2026-11-24',
  status: 'Por hacer',
  predecessors: [],
  note: '',
  ...overrides,
})

describe('domain/tasks', () => {
  it('automatically blocks tasks with unfinished predecessors and unblocks when finished', () => {
    const initial: DomainTask[] = [
      makeTask({ id: 'a', status: 'En curso' }),
      makeTask({ id: 'b', status: 'Por hacer', predecessors: ['a'] }),
    ]

    const blocked = normalizeTasks(initial)
    expect(blocked.find((t) => t.id === 'b')?.status).toBe('Bloqueadas')

    const completedPred = blocked.map((t) =>
      t.id === 'a' ? { ...t, status: 'Hechas' as const } : t,
    )
    const unblocked = normalizeTasks(completedPred)
    expect(unblocked.find((t) => t.id === 'b')?.status).toBe('Por hacer')
  })

  it('detects direct and transitive dependency cycles', () => {
    const tasks: DomainTask[] = [
      makeTask({ id: 'a' }),
      makeTask({ id: 'b', predecessors: ['a'] }),
      makeTask({ id: 'c', predecessors: ['b'] }),
    ]

    expect(wouldCreateCycle(tasks, 'a', ['a'])).toBe(true)
    expect(wouldCreateCycle(tasks, 'a', ['c'])).toBe(true)
    expect(wouldCreateCycle(tasks, 'c', ['a'])).toBe(false)
  })

  it('validates that startDate is not after dueDate', () => {
    expect(validateTaskDates('2026-11-25', '2026-11-24')).not.toBeNull()
    expect(validateTaskDates('2026-11-24', '2026-11-24')).toBeNull()
    expect(validateTaskDates('2026-11-22', '2026-11-25')).toBeNull()
  })

  it('computes critical path along the longest dependency chain', () => {
    const tasks: DomainTask[] = [
      makeTask({ id: 'a', startDate: '2026-11-20', dueDate: '2026-11-24' }),
      makeTask({ id: 'b', startDate: '2026-11-25', dueDate: '2026-11-28', predecessors: ['a'] }),
      makeTask({ id: 'c', startDate: '2026-11-25', dueDate: '2026-11-25', predecessors: ['a'] }),
      makeTask({ id: 'solo', startDate: '2026-11-20', dueDate: '2026-11-30' }),
    ]

    const critical = computeCriticalPathIds(tasks)
    expect(critical.has('a')).toBe(true)
    expect(critical.has('b')).toBe(true)
    expect(critical.has('c')).toBe(false)
    expect(critical.has('solo')).toBe(false)
  })

  it('builds overdue, due-soon, and column accumulation alerts', () => {
    const tasks: DomainTask[] = [
      makeTask({ id: 'late', title: 'Confirmar espacio', status: 'En curso', dueDate: '2026-11-24' }),
      makeTask({ id: 'dep', status: 'Bloqueadas', predecessors: ['late'], dueDate: '2026-11-28' }),
      makeTask({ id: 'soon', title: 'Contactar voluntarios', status: 'En curso', dueDate: '2026-11-27' }),
      makeTask({ id: 't1', status: 'Por hacer', dueDate: '2026-12-05' }),
      makeTask({ id: 't2', status: 'Por hacer', dueDate: '2026-12-06' }),
      makeTask({ id: 't3', status: 'Por hacer', dueDate: '2026-12-07' }),
    ]

    const alerts = buildProjectAlerts(tasks, '2026-11-26')
    expect(alerts.some((a) => a.label === 'Retraso con impacto' && a.impact === 1)).toBe(true)
    expect(alerts.some((a) => a.label === 'Por vencer' && a.taskId === 'soon')).toBe(true)
    expect(alerts.some((a) => a.label === 'Acumulación en columna')).toBe(true)
  })
})
