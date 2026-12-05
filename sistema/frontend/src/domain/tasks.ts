export type TaskStatus = 'Por hacer' | 'En curso' | 'Bloqueadas' | 'Hechas'

export interface DomainTask {
  id: string
  title: string
  assignee_id?: string | null
  owner: string
  initials: string
  startDate: string
  dueDate: string
  durationDays?: number
  status: TaskStatus
  predecessors: string[]
  note: string
}

export interface DomainAlert {
  id: string
  taskId?: string
  title: string
  label: 'Retraso con impacto' | 'Por vencer' | 'Acumulación en columna'
  detail: string
  dateLabel: string
  impact?: number
}

const MS_PER_DAY = 86_400_000

/** Parse a YYYY-MM-DD string into a UTC midnight timestamp, or null if invalid. */
function parseUtcDay(value: string): number | null {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return null
  return Date.UTC(year, month - 1, day)
}

/** Format YYYY-MM-DD in Spanish short date (e.g. "24 nov 2026"). */
export function formatShortDate(value: string): string {
  const utc = parseUtcDay(value)
  if (utc === null) return value || 'Sin fecha'
  const [year] = value.split('-')
  const formatted = new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
    .format(new Date(utc))
    .replace('.', '')
  return `${formatted} ${year}`
}

/** Return day difference (target - reference) in whole days. */
export function dayDistance(targetDate: string, referenceDate?: string): number | null {
  const target = parseUtcDay(targetDate)
  if (target === null) return null
  let refUtc: number
  if (referenceDate) {
    const parsed = parseUtcDay(referenceDate)
    if (parsed === null) return null
    refUtc = parsed
  } else {
    const now = new Date()
    refUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  }
  return Math.round((target - refUtc) / MS_PER_DAY)
}

/** Validate that startDate is not after dueDate when both are provided. */
export function validateTaskDates(startDate: string, dueDate: string): string | null {
  const start = parseUtcDay(startDate)
  const due = parseUtcDay(dueDate)
  if (start !== null && due !== null && start > due) {
    return 'La fecha de inicio no puede ser posterior a la fecha límite.'
  }
  return null
}

/** Return true if linking candidatePredecessors to taskId would create a dependency cycle. */
export function wouldCreateCycle(
  tasks: readonly DomainTask[],
  taskId: string,
  candidatePredecessors: readonly string[],
): boolean {
  if (candidatePredecessors.includes(taskId)) return true
  const byId = new Map(tasks.map((task) => [task.id, task]))

  const reaches = (startId: string, targetId: string, visited = new Set<string>()): boolean => {
    if (startId === targetId) return true
    if (visited.has(startId)) return false
    visited.add(startId)
    const parents = byId.get(startId)?.predecessors ?? []
    return parents.some((parentId) => reaches(parentId, targetId, visited))
  }

  return candidatePredecessors.some((predId) => reaches(predId, taskId))
}

/**
 * Enforce automatic blocking:
 * - Any task with at least one unfinished predecessor becomes 'Bloqueadas'.
 * - A previously 'Bloqueadas' task whose predecessors are all 'Hechas' moves to 'Por hacer'.
 */
export function normalizeTasks(tasks: readonly DomainTask[]): DomainTask[] {
  const lookup = new Map(tasks.map((task) => [task.id, task]))

  return tasks.map((task) => {
    const hasUnfinishedPredecessor = task.predecessors.some(
      (predId) => lookup.get(predId)?.status !== 'Hechas',
    )
    if (hasUnfinishedPredecessor) {
      return task.status === 'Bloqueadas' ? task : { ...task, status: 'Bloqueadas' }
    }
    if (task.status === 'Bloqueadas') {
      return { ...task, status: 'Por hacer' }
    }
    return task
  })
}

export function taskDurationDays(task: DomainTask): number {
  if (typeof task.durationDays === 'number' && Number.isFinite(task.durationDays) && task.durationDays >= 1) {
    return Math.round(task.durationDays)
  }
  const start = parseUtcDay(task.startDate)
  const due = parseUtcDay(task.dueDate)
  if (start !== null && due !== null && due >= start) {
    return Math.max(1, Math.round((due - start) / MS_PER_DAY) + 1)
  }
  return 1
}

/**
 * Compute task IDs belonging to the critical path (longest dependency chain by duration).
 * Only considers tasks that participate in at least one dependency link.
 */
export function computeCriticalPathIds(tasks: readonly DomainTask[]): Set<string> {
  const dependentIds = new Set<string>()
  const byId = new Map<string, DomainTask>()
  for (const task of tasks) {
    byId.set(task.id, task)
    if (task.predecessors.length > 0) {
      dependentIds.add(task.id)
      task.predecessors.forEach((predId) => {
        if (tasks.some((candidate) => candidate.id === predId)) {
          dependentIds.add(predId)
        }
      })
    }
  }

  if (dependentIds.size === 0) return new Set()

  const memo = new Map<string, { weight: number; bestPred: string | null }>()
  const visiting = new Set<string>()

  const longestTo = (id: string): number => {
    const cached = memo.get(id)
    if (cached) return cached.weight
    if (visiting.has(id)) return 0

    const task = byId.get(id)
    if (!task) return 0

    visiting.add(id)
    let bestWeight = 0
    let bestPred: string | null = null

    for (const predId of task.predecessors) {
      if (!byId.has(predId)) continue
      const candidateWeight = longestTo(predId)
      if (candidateWeight > bestWeight) {
        bestWeight = candidateWeight
        bestPred = predId
      }
    }
    visiting.delete(id)

    const total = bestWeight + taskDurationDays(task)
    memo.set(id, { weight: total, bestPred })
    return total
  }

  let endId: string | null = null
  let maxWeight = -1

  for (const id of dependentIds) {
    const weight = longestTo(id)
    if (weight > maxWeight) {
      maxWeight = weight
      endId = id
    }
  }

  const critical = new Set<string>()
  let cursor = endId
  while (cursor && !critical.has(cursor)) {
    critical.add(cursor)
    cursor = memo.get(cursor)?.bestPred ?? null
  }
  return critical
}

/** Build in-app alerts from current task state (overdue/blocking, due soon, column accumulation). */
export function buildProjectAlerts(
  tasks: readonly DomainTask[],
  referenceDate?: string,
): DomainAlert[] {
  const openTasks = tasks.filter((task) => task.status !== 'Hechas')
  const criticalIds = computeCriticalPathIds(tasks)
  const alerts: DomainAlert[] = []

  for (const task of openTasks) {
    if (task.status === 'Bloqueadas') continue
    const distance = dayDistance(task.dueDate, referenceDate)
    if (distance !== null && distance < 0) {
      const impact = openTasks.filter((candidate) =>
        candidate.predecessors.includes(task.id),
      ).length
      const criticalSuffix = criticalIds.has(task.id) ? ' de la ruta crítica del proyecto' : ''
      alerts.push({
        id: `overdue-${task.id}`,
        taskId: task.id,
        title: task.title,
        label: 'Retraso con impacto',
        detail:
          impact > 0
            ? `Bloquea ${impact} tarea${impact === 1 ? '' : 's'}${criticalSuffix}.`
            : 'La fecha límite ya pasó. Revisa el siguiente paso con el equipo.',
        dateLabel: `Venció el ${formatShortDate(task.dueDate)}`,
        impact,
      })
    } else if (distance !== null && distance >= 0 && distance <= 2) {
      alerts.push({
        id: `due-${task.id}`,
        taskId: task.id,
        title: task.title,
        label: 'Por vencer',
        detail: `Vence el ${formatShortDate(task.dueDate)}. Aún hay tiempo para mantener el plan en marcha.`,
        dateLabel: distance === 0 ? 'Vence hoy' : `En ${distance} día${distance === 1 ? '' : 's'}`,
      })
    }
  }

  const todoCount = openTasks.filter((task) => task.status === 'Por hacer').length
  if (todoCount >= 3) {
    alerts.push({
      id: 'accumulation-todo',
      title: 'Acumulación en «Por hacer»',
      label: 'Acumulación en columna',
      detail: `Hay ${todoCount} tareas por iniciar. Revisa la distribución del equipo.`,
      dateLabel: 'Esta semana',
    })
  }

  return alerts
}
