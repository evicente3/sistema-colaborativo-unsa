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

export interface RebalanceSuggestion {
  taskId: string
  taskTitle: string
  fromOwner: string
  toOwner: string
  deltaBefore: number
  deltaAfter: number
  fromPending: number
  fromCompleted: number
  toPending: number
  toCompleted: number
}

export interface DomainAlert {
  id: string
  taskId?: string
  title: string
  label:
    | 'Retraso con impacto'
    | 'Por vencer'
    | 'Acumulación en columna'
    | 'Desbalance de carga'
  detail: string
  dateLabel: string
  impact?: number
  rebalance?: RebalanceSuggestion
}

export interface MemberWorkload {
  memberName: string
  load: number
  completedLoad: number
  totalEffort: number
  activeTasks: number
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
  memberNames: readonly string[] = [],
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

  if (memberNames.length >= 2) {
    const rebalance = suggestRebalanceMove(tasks, memberNames, referenceDate)
    if (rebalance) {
      alerts.push({
        id: `imbalance-${rebalance.taskId}`,
        taskId: rebalance.taskId,
        title: `Sugerencia opcional: aliviar carga de ${rebalance.fromOwner}`,
        label: 'Desbalance de carga',
        detail: `${rebalance.fromOwner}: ${rebalance.fromPending.toFixed(1)} pts pendientes (${rebalance.fromCompleted.toFixed(1)} completados) vs. ${rebalance.toOwner}: ${rebalance.toPending.toFixed(1)} pts pendientes (${rebalance.toCompleted.toFixed(1)} completados). Pasar «${rebalance.taskTitle}» a ${rebalance.toOwner} reduce el desbalance de ${rebalance.deltaBefore.toFixed(1)} a ${rebalance.deltaAfter.toFixed(1)} pts sin tocar la ruta crítica.`,
        dateLabel: 'Opcional · HLFET',
        rebalance,
      })
    }
  }

  return alerts
}

function isUnassignedOwner(owner: string | undefined): boolean {
  const trimmed = owner?.trim() ?? ''
  return trimmed === '' || trimmed === 'Sin asignar'
}

function taskBaseDuration(task: Partial<DomainTask>, referenceDate?: string): number {
  if (typeof task.durationDays === 'number' && Number.isFinite(task.durationDays) && task.durationDays >= 1) {
    return Math.round(task.durationDays)
  }
  const start = task.startDate ? parseUtcDay(task.startDate) : null
  const due = task.dueDate ? parseUtcDay(task.dueDate) : null
  if (start !== null && due !== null && due >= start) {
    return Math.max(1, Math.round((due - start) / MS_PER_DAY) + 1)
  }
  if (due !== null) {
    const diff = dayDistance(task.dueDate!, referenceDate)
    return diff !== null ? Math.max(1, diff + 1) : 1
  }
  return 1
}

/** Compute weighted effort w_j = d_j * alpha_j * beta_j for a task. */
export function computeTaskWeight(
  task: Pick<DomainTask, 'id' | 'startDate' | 'dueDate' | 'durationDays' | 'status'>,
  criticalIds: ReadonlySet<string>,
  referenceDate?: string,
): number {
  const alpha = task.status === 'Hechas' ? 0 : task.status === 'En curso' ? 0.5 : 1.0
  if (alpha === 0) return 0
  const d = taskBaseDuration(task, referenceDate)
  const beta = criticalIds.has(task.id) ? 1.25 : 1.0
  return Number((d * alpha * beta).toFixed(2))
}

/** Compute active pending load, completed effort, total effort, and active task count per member. */
export function computeMemberWorkloads(
  tasks: readonly DomainTask[],
  memberNames: readonly string[],
  criticalIds: ReadonlySet<string>,
  referenceDate?: string,
): MemberWorkload[] {
  const map = new Map<string, MemberWorkload>()
  for (const name of memberNames) {
    map.set(name, { memberName: name, load: 0, completedLoad: 0, totalEffort: 0, activeTasks: 0 })
  }
  for (const task of tasks) {
    if (isUnassignedOwner(task.owner)) continue
    const entry = map.get(task.owner)
    if (!entry) continue
    if (task.status === 'Hechas') {
      entry.completedLoad = Number(
        (entry.completedLoad + taskBaseDuration(task, referenceDate)).toFixed(2),
      )
    } else {
      entry.load = Number(
        (entry.load + computeTaskWeight(task, criticalIds, referenceDate)).toFixed(2),
      )
      entry.activeTasks += 1
    }
    entry.totalEffort = Number((entry.load + entry.completedLoad).toFixed(2))
  }
  return Array.from(map.values())
}

/** Flow A: Suggest optimal assignee for a new task using List Scheduling. */
export function suggestOptimalAssignee(
  draftTask: Pick<DomainTask, 'startDate' | 'dueDate' | 'durationDays' | 'predecessors'> & {
    status?: DomainTask['status']
  },
  tasks: readonly DomainTask[],
  memberNames: readonly string[],
  referenceDate?: string,
): MemberWorkload | null {
  if (memberNames.length === 0) return null
  const criticalIds = computeCriticalPathIds(tasks)
  const workloads = computeMemberWorkloads(tasks, memberNames, criticalIds, referenceDate)
  const draftWeight = computeTaskWeight(
    {
      id: '__draft__',
      startDate: draftTask.startDate,
      dueDate: draftTask.dueDate,
      durationDays: draftTask.durationDays,
      status: draftTask.status ?? 'Por hacer',
    },
    criticalIds,
    referenceDate,
  )

  const workloadByName = new Map(workloads.map((w) => [w.memberName, w.load]))
  const taskById = new Map(tasks.map((t) => [t.id, t]))
  let predFinish = 0
  for (const predId of draftTask.predecessors) {
    const pred = taskById.get(predId)
    if (!pred || pred.status === 'Hechas') continue
    const predWeight = computeTaskWeight(pred, criticalIds, referenceDate)
    const ownerLoad = !isUnassignedOwner(pred.owner) ? workloadByName.get(pred.owner) ?? 0 : 0
    predFinish = Math.max(predFinish, ownerLoad > 0 ? ownerLoad : predWeight)
  }

  let best: { member: MemberWorkload; finishTime: number; idle: number } | null = null
  for (const member of workloads) {
    const startTime = Math.max(member.load, predFinish)
    const finishTime = Number((startTime + draftWeight).toFixed(2))
    const idle = Math.max(0, predFinish - member.load)

    if (!best) {
      best = { member, finishTime, idle }
    } else if (finishTime < best.finishTime - 1e-6) {
      best = { member, finishTime, idle }
    } else if (Math.abs(finishTime - best.finishTime) <= 1e-6) {
      if (idle < best.idle - 1e-6) {
        best = { member, finishTime, idle }
      } else if (Math.abs(idle - best.idle) <= 1e-6 && member.activeTasks < best.member.activeTasks) {
        best = { member, finishTime, idle }
      }
    }
  }

  return best?.member ?? null
}

/**
 * Flow C (Fair & Optional): Suggest moving one non-critical 'Por hacer' task
 * from overloaded to least-loaded member without penalizing members who already
 * completed equal or greater total effort.
 */
export function suggestRebalanceMove(
  tasks: readonly DomainTask[],
  memberNames: readonly string[],
  referenceDate?: string,
): RebalanceSuggestion | null {
  if (memberNames.length < 2) return null
  const criticalIds = computeCriticalPathIds(tasks)
  const workloads = computeMemberWorkloads(tasks, memberNames, criticalIds, referenceDate)
  if (workloads.length < 2) return null

  const sorted = [...workloads].sort((a, b) => b.load - a.load)
  const maxMember = sorted[0]
  const minMember = sorted[sorted.length - 1]
  const deltaBefore = Number((maxMember.load - minMember.load).toFixed(2))
  const avg = workloads.reduce((acc, w) => acc + w.load, 0) / workloads.length

  if (deltaBefore <= 3.0 && (avg === 0 || deltaBefore <= 0.35 * avg)) {
    return null
  }

  const candidates = tasks.filter(
    (t) =>
      t.owner === maxMember.memberName &&
      t.status === 'Por hacer' &&
      !criticalIds.has(t.id),
  )

  let best: RebalanceSuggestion | null = null
  for (const task of candidates) {
    const w = computeTaskWeight(task, criticalIds, referenceDate)
    if (w <= 0) continue

    // Fairness guard: do not transfer work to someone whose total effort (pending + completed) would exceed the sender's
    if (minMember.totalEffort + w > maxMember.totalEffort + 1e-6) continue

    const nextMaxLoad = maxMember.load - w
    const nextMinLoad = minMember.load + w
    const nextLoads = workloads.map((m) => {
      if (m.memberName === maxMember.memberName) return nextMaxLoad
      if (m.memberName === minMember.memberName) return nextMinLoad
      return m.load
    })
    const deltaAfter = Number((Math.max(...nextLoads) - Math.min(...nextLoads)).toFixed(2))
    if (deltaAfter >= deltaBefore - 1e-6) continue

    if (!best || deltaAfter < best.deltaAfter) {
      best = {
        taskId: task.id,
        taskTitle: task.title,
        fromOwner: maxMember.memberName,
        toOwner: minMember.memberName,
        deltaBefore,
        deltaAfter,
        fromPending: maxMember.load,
        fromCompleted: maxMember.completedLoad,
        toPending: minMember.load,
        toCompleted: minMember.completedLoad,
      }
    }
  }

  return best
}
