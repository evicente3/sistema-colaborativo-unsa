import { normalizeTasks, taskDurationDays, wouldCreateCycle, type DomainTask } from './tasks'

export interface DelegationMember {
  name: string
  initials: string
}

export interface HlfetOptions {
  /** Schedule start date in YYYY-MM-DD (defaults to today UTC). */
  startDate?: string
}

export interface HlfetTaskAssignment {
  taskId: string
  owner: string
  initials: string
  startDate: string
  dueDate: string
  level: number
}

export interface HlfetScheduleResult {
  tasks: DomainTask[]
  assignments: HlfetTaskAssignment[]
  hasDateChanges: boolean
}

const MS_PER_DAY = 86_400_000

function parseBaseDayUtc(startDate?: string): number {
  if (startDate) {
    const [year, month, day] = startDate.split('-').map(Number)
    if (year && month && day) {
      return Date.UTC(year, month - 1, day)
    }
  }
  const now = new Date()
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
}

function addDaysIso(baseUtc: number, offsetDays: number): string {
  const date = new Date(baseUtc + offsetDays * MS_PER_DAY)
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Compute static b-levels (longest path of durationDays to a sink) for active tasks.
 */
function computeStaticLevels(
  activeTasks: readonly DomainTask[],
  successorsById: Map<string, string[]>,
): Map<string, number> {
  const taskById = new Map(activeTasks.map((t) => [t.id, t]))
  const memo = new Map<string, number>()

  const getLevel = (taskId: string): number => {
    const cached = memo.get(taskId)
    if (cached !== undefined) return cached
    const task = taskById.get(taskId)
    if (!task) return 0
    const duration = taskDurationDays(task)
    const succs = successorsById.get(taskId) ?? []
    const maxSuccLevel = succs.reduce((best, succId) => Math.max(best, getLevel(succId)), 0)
    const level = duration + maxSuccLevel
    memo.set(taskId, level)
    return level
  }

  for (const task of activeTasks) {
    getLevel(task.id)
  }
  return memo
}

/**
 * Execute HLFET (Highest Level First with Estimated Times) automatic task delegation.
 * Preserves 'Hechas' tasks (owner and dates) while treating them as completed predecessors.
 */
export function scheduleTasksWithHlfet(
  tasks: readonly DomainTask[],
  members: readonly DelegationMember[],
  options: HlfetOptions = {},
): HlfetScheduleResult {
  if (members.length === 0) {
    throw new Error('Se requiere al menos un integrante para delegar tareas.')
  }

  for (const task of tasks) {
    if (wouldCreateCycle(tasks, task.id, task.predecessors)) {
      throw new Error('No se puede ejecutar HLFET porque existen dependencias circulares.')
    }
  }

  const activeTasks = tasks.filter((t) => t.status !== 'Hechas')
  if (activeTasks.length === 0) {
    return {
      tasks: [...tasks],
      assignments: [],
      hasDateChanges: false,
    }
  }

  const baseUtc = parseBaseDayUtc(options.startDate)
  const activeById = new Map(activeTasks.map((t) => [t.id, t]))
  const orderIndex = new Map(activeTasks.map((t, idx) => [t.id, idx]))

  const successorsById = new Map<string, string[]>()
  const activePredsById = new Map<string, string[]>()
  const remainingPreds = new Map<string, number>()

  for (const task of activeTasks) {
    successorsById.set(task.id, [])
    const activePreds = task.predecessors.filter((predId) => activeById.has(predId))
    activePredsById.set(task.id, activePreds)
    remainingPreds.set(task.id, activePreds.length)
  }

  for (const task of activeTasks) {
    for (const predId of activePredsById.get(task.id) ?? []) {
      successorsById.get(predId)?.push(task.id)
    }
  }

  const levels = computeStaticLevels(activeTasks, successorsById)
  const memberFreeDay = members.map(() => 0)
  const finishDay = new Map<string, number>()
  const assignmentById = new Map<string, HlfetTaskAssignment>()

  const ready: DomainTask[] = activeTasks.filter((t) => (remainingPreds.get(t.id) ?? 0) === 0)

  const findBestPlacement = (task: DomainTask) => {
    const activePreds = activePredsById.get(task.id) ?? []
    const earliestDepDay = activePreds.reduce(
      (maxDay, predId) => Math.max(maxDay, finishDay.get(predId) ?? 0),
      0,
    )
    let bestMemberIdx = 0
    let bestStartDay = Math.max(earliestDepDay, memberFreeDay[0])
    for (let i = 1; i < members.length; i += 1) {
      const candidateStart = Math.max(earliestDepDay, memberFreeDay[i])
      if (
        candidateStart < bestStartDay ||
        (candidateStart === bestStartDay && memberFreeDay[i] < memberFreeDay[bestMemberIdx])
      ) {
        bestMemberIdx = i
        bestStartDay = candidateStart
      }
    }
    return { bestMemberIdx, bestStartDay }
  }

  while (ready.length > 0) {
    // Work-conserving HLFET: pick the task that can start earliest, breaking ties by highest b-level
    let chosenIdx = 0
    let chosenPlacement = findBestPlacement(ready[0])
    for (let i = 1; i < ready.length; i += 1) {
      const candidate = ready[i]
      const placement = findBestPlacement(candidate)
      const levelDiff = (levels.get(candidate.id) ?? 0) - (levels.get(ready[chosenIdx].id) ?? 0)
      const isBetter =
        placement.bestStartDay < chosenPlacement.bestStartDay ||
        (placement.bestStartDay === chosenPlacement.bestStartDay &&
          (levelDiff > 0 ||
            (levelDiff === 0 &&
              (orderIndex.get(candidate.id) ?? 0) < (orderIndex.get(ready[chosenIdx].id) ?? 0))))
      if (isBetter) {
        chosenIdx = i
        chosenPlacement = placement
      }
    }

    const [current] = ready.splice(chosenIdx, 1)
    const { bestMemberIdx, bestStartDay } = chosenPlacement

    const duration = taskDurationDays(current)
    const endDay = bestStartDay + duration
    memberFreeDay[bestMemberIdx] = endDay
    finishDay.set(current.id, endDay)

    const member = members[bestMemberIdx]
    const assignment: HlfetTaskAssignment = {
      taskId: current.id,
      owner: member.name,
      initials: member.initials,
      startDate: addDaysIso(baseUtc, bestStartDay),
      dueDate: addDaysIso(baseUtc, endDay - 1),
      level: levels.get(current.id) ?? duration,
    }
    assignmentById.set(current.id, assignment)

    for (const succId of successorsById.get(current.id) ?? []) {
      const nextCount = (remainingPreds.get(succId) ?? 1) - 1
      remainingPreds.set(succId, nextCount)
      if (nextCount === 0) {
        const succTask = activeById.get(succId)
        if (succTask) ready.push(succTask)
      }
    }
  }

  let hasDateChanges = false
  const updatedTasks = tasks.map((task) => {
    const assigned = assignmentById.get(task.id)
    if (!assigned) return task
    if (task.startDate !== assigned.startDate || task.dueDate !== assigned.dueDate) {
      hasDateChanges = true
    }
    return {
      ...task,
      owner: assigned.owner,
      initials: assigned.initials,
      startDate: assigned.startDate,
      dueDate: assigned.dueDate,
    }
  })

  return {
    tasks: normalizeTasks(updatedTasks),
    assignments: Array.from(assignmentById.values()),
    hasDateChanges,
  }
}
