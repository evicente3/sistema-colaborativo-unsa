import { describe, expect, it } from 'vitest'
import { scheduleTasksWithHlfet, type DelegationMember } from './hlfet'
import type { DomainTask } from './tasks'

const MEMBERS: DelegationMember[] = [
  { name: 'Ana Torres', initials: 'AT' },
  { name: 'Diego Ruiz', initials: 'DR' },
]

function makeTask(
  id: string,
  durationDays: number,
  predecessors: string[] = [],
  overrides: Partial<DomainTask> = {},
): DomainTask {
  return {
    id,
    title: `Tarea ${id}`,
    owner: 'Equipo',
    initials: 'EQ',
    startDate: '',
    dueDate: '',
    durationDays,
    status: 'Por hacer',
    predecessors,
    note: '',
    ...overrides,
  }
}

describe('scheduleTasksWithHlfet', () => {
  it('delegates an initial plan from zero by highest b-level and earliest member availability', () => {
    // A (2d) -> B (4d) [level A = 6, level B = 4]
    // C (3d) independent [level C = 3]
    // Expected order: A first (level 6) -> Ana (days 0..1), then C (level 3) -> Diego (days 0..2),
    // then B (level 4, unlocked by A at day 2) -> Ana (days 2..5)
    const tasks: DomainTask[] = [
      makeTask('A', 2),
      makeTask('B', 4, ['A']),
      makeTask('C', 3),
    ]

    const result = scheduleTasksWithHlfet(tasks, MEMBERS, { startDate: '2026-12-01' })

    expect(result.assignments.map((a) => a.taskId)).toEqual(['A', 'C', 'B'])
    expect(result.hasDateChanges).toBe(true)

    const byId = new Map(result.tasks.map((t) => [t.id, t]))
    expect(byId.get('A')).toMatchObject({
      owner: 'Ana Torres',
      initials: 'AT',
      startDate: '2026-12-01',
      dueDate: '2026-12-02',
    })
    expect(byId.get('C')).toMatchObject({
      owner: 'Diego Ruiz',
      initials: 'DR',
      startDate: '2026-12-01',
      dueDate: '2026-12-03',
    })
    expect(byId.get('B')).toMatchObject({
      owner: 'Ana Torres',
      initials: 'AT',
      startDate: '2026-12-03',
      dueDate: '2026-12-06',
      status: 'Bloqueadas',
    })
  })

  it('preserves Hechas tasks (owner and dates) and replans remaining active tasks', () => {
    const tasks: DomainTask[] = [
      makeTask('done-1', 3, [], {
        owner: 'Lucía Vega',
        initials: 'LV',
        startDate: '2026-11-20',
        dueDate: '2026-11-22',
        status: 'Hechas',
      }),
      makeTask('next-1', 2, ['done-1'], { status: 'En curso' }),
      makeTask('next-2', 4, ['next-1'], { status: 'Bloqueadas' }),
      makeTask('side-1', 1, ['done-1'], { status: 'Por hacer' }),
    ]

    const result = scheduleTasksWithHlfet(tasks, MEMBERS, { startDate: '2026-12-05' })

    const byId = new Map(result.tasks.map((t) => [t.id, t]))
    // Completed task keeps original owner and dates
    expect(byId.get('done-1')).toMatchObject({
      owner: 'Lucía Vega',
      initials: 'LV',
      startDate: '2026-11-20',
      dueDate: '2026-11-22',
      status: 'Hechas',
    })

    // next-1 has higher level (2 + 4 = 6) than side-1 (1), so next-1 goes first to Ana
    expect(byId.get('next-1')).toMatchObject({
      owner: 'Ana Torres',
      startDate: '2026-12-05',
      dueDate: '2026-12-06',
      status: 'En curso',
    })
    // side-1 runs in parallel with Diego
    expect(byId.get('side-1')).toMatchObject({
      owner: 'Diego Ruiz',
      startDate: '2026-12-05',
      dueDate: '2026-12-05',
      status: 'Por hacer',
    })
    // next-2 depends on next-1 (finishes Dec 6), so starts Dec 7 on Diego (free since Dec 6)
    expect(byId.get('next-2')).toMatchObject({
      owner: 'Diego Ruiz',
      startDate: '2026-12-07',
      dueDate: '2026-12-10',
      status: 'Bloqueadas',
    })
  })

  it('throws when there are no members or when a dependency cycle exists', () => {
    const valid = [makeTask('A', 2)]
    expect(() => scheduleTasksWithHlfet(valid, [])).toThrow(/integrante/i)

    const cyclic = [makeTask('A', 2, ['B']), makeTask('B', 2, ['A'])]
    expect(() => scheduleTasksWithHlfet(cyclic, MEMBERS)).toThrow(/circulares/i)
  })

  it('assigns unassigned active tasks alongside other active tasks', () => {
    const tasks: DomainTask[] = [
      makeTask('u-1', 2, [], {
        assignee_id: null,
        owner: 'Sin asignar',
        initials: '—',
        status: 'Por hacer',
      }),
      makeTask('a-1', 1, ['u-1'], {
        owner: 'Ana Torres',
        initials: 'AT',
        status: 'Bloqueadas',
      }),
    ]

    const result = scheduleTasksWithHlfet(tasks, MEMBERS, { startDate: '2026-12-05' })
    const byId = new Map(result.tasks.map((t) => [t.id, t]))

    expect(result.assignments).toHaveLength(2)
    expect(byId.get('u-1')?.owner).toBe('Ana Torres')
    expect(byId.get('a-1')?.owner).toBe('Diego Ruiz')
  })
})
