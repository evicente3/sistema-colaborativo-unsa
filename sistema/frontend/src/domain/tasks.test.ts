import { describe, expect, it } from 'vitest'
import {
  buildProjectAlerts,
  computeCriticalPathIds,
  computeTaskWeight,
  normalizeTasks,
  suggestOptimalAssignee,
  suggestRebalanceMove,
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

  it('suggests optimal assignee for Flow A using weighted List Scheduling', () => {
    const tasks: DomainTask[] = [
      makeTask({ id: 'a1', owner: 'Ana', status: 'Por hacer', startDate: '2026-11-01', dueDate: '2026-11-05' }),
      makeTask({ id: 'l1', owner: 'Luis', status: 'En curso', startDate: '2026-11-01', dueDate: '2026-11-02' }),
    ]
    expect(computeTaskWeight(tasks[1], new Set())).toBe(1)
    const suggested = suggestOptimalAssignee(
      { startDate: '2026-11-01', dueDate: '2026-11-02', durationDays: 2, predecessors: [] },
      tasks,
      ['Ana', 'Luis'],
    )
    expect(suggested?.memberName).toBe('Luis')
  })

  it('protects critical/in-progress tasks and members who already completed their share in Flow C', () => {
    const unbalanced: DomainTask[] = [
      makeTask({ id: 'c1', owner: 'Ana', status: 'Por hacer', startDate: '2026-11-01', dueDate: '2026-11-05' }),
      makeTask({ id: 'c2', owner: 'Ana', status: 'Bloqueadas', predecessors: ['c1'], startDate: '2026-11-06', dueDate: '2026-11-10' }),
      makeTask({ id: 'active', owner: 'Ana', status: 'En curso', startDate: '2026-11-01', dueDate: '2026-11-04' }),
      makeTask({ id: 'free', owner: 'Ana', status: 'Por hacer', startDate: '2026-11-01', dueDate: '2026-11-04' }),
    ]
    const move = suggestRebalanceMove(unbalanced, ['Ana', 'Luis'])
    expect(move).not.toBeNull()
    expect(move?.taskId).toBe('free')
    expect(move?.toOwner).toBe('Luis')

    // Fairness guard: Luis already completed 8 days of work, Ana has 6 days pending and 0 completed
    const fairCase: DomainTask[] = [
      makeTask({ id: 'done1', owner: 'Luis', status: 'Hechas', startDate: '2026-11-01', dueDate: '2026-11-08' }),
      makeTask({ id: 'p1', owner: 'Ana', status: 'Por hacer', startDate: '2026-11-01', dueDate: '2026-11-06' }),
    ]
    expect(suggestRebalanceMove(fairCase, ['Ana', 'Luis'])).toBeNull()
  })
})
