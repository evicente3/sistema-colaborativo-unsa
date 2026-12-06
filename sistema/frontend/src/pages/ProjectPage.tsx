import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowRight, Bell, CheckCircle2, Copy, Plus, Sparkles, Users } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { AlertsView } from '../components/workspace/AlertsView'
import { CloseProjectDrawer } from '../components/workspace/CloseProjectDrawer'
import { InviteDrawer } from '../components/workspace/InviteDrawer'
import { KanbanBoard } from '../components/workspace/KanbanBoard'
import { TaskDrawer } from '../components/workspace/TaskDrawer'
import { TimelineView } from '../components/workspace/TimelineView'
import { scheduleTasksWithHlfet, type HlfetScheduleResult } from '../domain/hlfet'
import {
  buildProjectAlerts,
  computeCriticalPathIds,
  normalizeTasks,
  type DomainTask,
  type RebalanceSuggestion,
  type TaskStatus,
} from '../domain/tasks'
import {
  apiClient,
  getStoredUser,
  type ProjectMember,
  type ProjectSummary,
} from '../lib/apiClient'

type WorkspaceView = 'Tablero' | 'Cronograma' | 'Alertas'
type ActiveDrawer = 'none' | 'task' | 'invite' | 'close'

function memberDisplayName(member: ProjectMember): string {
  return member.full_name?.trim() || member.email?.trim() || 'Integrante'
}

function memberInitials(name: string): string {
  const parts = name.split(/[\s@._-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

export function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const [project, setProject] = useState<ProjectSummary | null>(null)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState(false)

  const [view, setView] = useState<WorkspaceView>('Tablero')
  const [drawer, setDrawer] = useState<ActiveDrawer>('none')
  const [editingTask, setEditingTask] = useState<DomainTask | null>(null)
  const [tasks, setTasks] = useState<DomainTask[]>([])
  const [isClosed, setIsClosed] = useState(false)
  const [pendingDelegation, setPendingDelegation] = useState<HlfetScheduleResult | null>(null)
  const [delegationError, setDelegationError] = useState<string | null>(null)
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<string>>(() => new Set())

  const currentUser = getStoredUser()
  const currentMember = members.find((m) => m.user_id === currentUser?.id)
  const isCoordinator = currentMember?.role === 'coordinator'

  const loadProject = useCallback(async () => {
    if (!projectId) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setErrorMessage(null)

    try {
      const bundle = await apiClient.getProject(projectId, currentUser?.id)
      if (!bundle) {
        setProject(null)
        setMembers([])
        setTasks([])
        return
      }
      setProject(bundle.project)
      setIsClosed(bundle.project.status === 'Completado')
      setMembers(bundle.members)
      setTasks(normalizeTasks(bundle.tasks))
    } catch {
      setErrorMessage('No se pudo cargar el proyecto. Intenta de nuevo.')
    } finally {
      setIsLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void loadProject()
  }, [loadProject])

  const handleCopyInviteCode = async () => {
    if (!project) return
    try {
      await navigator.clipboard?.writeText(project.invite_code)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 2000)
    } catch {
      setCopiedCode(false)
    }
  }

  const normalizedTasks = useMemo(() => normalizeTasks(tasks), [tasks])
  const criticalIds = useMemo(() => computeCriticalPathIds(normalizedTasks), [normalizedTasks])

  const memberViews = useMemo(
    () =>
      members.map((m) => {
        const displayName = memberDisplayName(m)
        return {
          id: m.user_id,
          displayName,
          email: m.email,
          avatarUrl: m.avatar_url,
          initials: memberInitials(displayName),
          role: m.role,
        }
      }),
    [members],
  )

  const memberOptions = useMemo(
    () =>
      memberViews.length > 0
        ? memberViews.map((m) => ({ name: m.displayName, initials: m.initials }))
        : [{ name: 'Equipo', initials: 'EQ' }],
    [memberViews],
  )

  const memberNames = useMemo(() => memberOptions.map((m) => m.name), [memberOptions])
  const alerts = useMemo(
    () =>
      buildProjectAlerts(normalizedTasks, undefined, memberNames).filter(
        (a) => !dismissedAlertIds.has(a.id),
      ),
    [normalizedTasks, memberNames, dismissedAlertIds],
  )
  const impactAlert = alerts.find((a) => a.label === 'Retraso con impacto' && (a.impact ?? 0) > 0)

  const currentUserName = currentUser?.full_name?.trim() || ''

  const displayedTasks = useMemo(() => {
    if (!pendingDelegation) return normalizedTasks
    const memberByName = new Map(memberViews.map((m) => [m.displayName, m]))
    const enriched = pendingDelegation.tasks.map((task) => {
      const matchedMember = memberByName.get(task.owner)
      if (!matchedMember) return task
      return {
        ...task,
        assignee_id: matchedMember.id,
        owner: matchedMember.displayName,
        initials: matchedMember.initials,
      }
    })
    return normalizeTasks(enriched)
  }, [memberViews, normalizedTasks, pendingDelegation])

  const previewChangesByTaskId = useMemo(() => {
    if (!pendingDelegation) return new Map<string, { ownerChanged: boolean; dateChanged: boolean }>()
    const originalById = new Map(normalizedTasks.map((t) => [t.id, t]))
    const changes = new Map<string, { ownerChanged: boolean; dateChanged: boolean }>()
    for (const assignment of pendingDelegation.assignments) {
      const original = originalById.get(assignment.taskId)
      if (!original) continue
      const ownerChanged = original.owner !== assignment.owner
      const dateChanged =
        original.startDate !== assignment.startDate || original.dueDate !== assignment.dueDate
      if (ownerChanged || dateChanged) {
        changes.set(assignment.taskId, { ownerChanged, dateChanged })
      }
    }
    return changes
  }, [normalizedTasks, pendingDelegation])

  const doneCount = displayedTasks.filter((t) => t.status === 'Hechas').length
  const totalCount = displayedTasks.length
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0

  const handleOpenCreateTask = () => {
    if (!isCoordinator || isClosed) return
    setEditingTask(null)
    setDrawer('task')
  }

  const handleOpenEditTask = (task: DomainTask) => {
    setEditingTask(task)
    setDrawer('task')
  }

  const handleSaveTask = async (draft: Omit<DomainTask, 'id'> & { id?: string }) => {
    if (!projectId) return
    try {
      const response = draft.id
        ? await apiClient.updateTask(
            draft.id,
            isCoordinator ? draft : { status: draft.status, note: draft.note },
          )
        : await apiClient.createTask(projectId, draft)
      setTasks(normalizeTasks(response.tasks))
      setDrawer('none')
      setEditingTask(null)
    } catch {
      setErrorMessage('No se pudo guardar la tarea en el servidor local.')
    }
  }

  const handleDeleteTask = async (taskId: string) => {
    if (!isCoordinator) return
    try {
      const response = await apiClient.deleteTask(taskId)
      setTasks(normalizeTasks(response.tasks))
      setDrawer('none')
      setEditingTask(null)
    } catch {
      setErrorMessage('No se pudo eliminar la tarea.')
    }
  }

  const handleQuickStatusChange = async (task: DomainTask, nextStatus: TaskStatus) => {
    if (isClosed) return
    const hasUnfinishedPredecessor = task.predecessors.some(
      (predId) => normalizedTasks.find((candidate) => candidate.id === predId)?.status !== 'Hechas',
    )
    if (task.status === 'Bloqueadas' || hasUnfinishedPredecessor) return
    if (!isCoordinator && task.owner !== currentUserName) return
    try {
      const response = await apiClient.updateTask(task.id, { status: nextStatus })
      setTasks(normalizeTasks(response.tasks))
    } catch {
      setErrorMessage('No se pudo actualizar el estado de la tarea.')
    }
  }

  const handleRebalance = async (suggestion: RebalanceSuggestion) => {
    if (!isCoordinator || isClosed) return
    try {
      const response = await apiClient.updateTask(suggestion.taskId, { owner: suggestion.toOwner })
      setTasks(normalizeTasks(response.tasks))
    } catch {
      setErrorMessage('No se pudo reasignar la tarea automáticamente.')
    }
  }

  const handleDismissAlert = (alertId: string) => {
    setDismissedAlertIds((prev) => new Set(prev).add(alertId))
  }

  const handlePreviewDelegation = () => {
    if (!isCoordinator || isClosed) return
    setDelegationError(null)
    try {
      const result = scheduleTasksWithHlfet(normalizedTasks, memberOptions)
      if (result.assignments.length === 0) {
        setDelegationError('No hay tareas pendientes o en curso para delegar.')
        return
      }
      setPendingDelegation(result)
    } catch (error) {
      setDelegationError(
        error instanceof Error ? error.message : 'No se pudo calcular la delegación automática.',
      )
    }
  }

  const handleConfirmDelegation = async () => {
    if (!projectId || !pendingDelegation) return
    try {
      const response = await apiClient.delegateProject(
        projectId,
        pendingDelegation.assignments.map((a) => ({
          taskId: a.taskId,
          owner: a.owner,
          startDate: a.startDate,
          dueDate: a.dueDate,
        })),
      )
      setTasks(normalizeTasks(response.tasks))
      setPendingDelegation(null)
    } catch {
      setErrorMessage('No se pudo aplicar la delegación automática en el servidor local.')
    }
  }

  const handleConfirmClose = async () => {
    if (!projectId || !isCoordinator) return
    try {
      await apiClient.closeProject(projectId)
      setIsClosed(true)
      setDrawer('none')
    } catch {
      setErrorMessage('No se pudo cerrar el proyecto.')
    }
  }

  if (isLoading) {
    return (
      <main data-testid="project-page">
        <div className="rounded-card border border-border bg-surface-card p-6 text-sm font-semibold text-text-muted shadow-card">
          Cargando proyecto...
        </div>
      </main>
    )
  }

  if (errorMessage) {
    return (
      <main data-testid="project-page" className="space-y-4">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-alert-late/25 bg-alert-late-soft p-4 text-alert-late-text"
        >
          <p className="text-sm font-semibold">{errorMessage}</p>
          <button type="button" onClick={() => void loadProject()} className="secondary-button">
            Reintentar
          </button>
        </div>
        <Link to="/dashboard" className="text-link">
          ← Volver a proyectos
        </Link>
      </main>
    )
  }

  if (!project) {
    return (
      <main data-testid="project-page" className="projects-empty space-y-4">
        <h1>Proyecto no encontrado</h1>
        <p>No existe o no tienes acceso a este proyecto.</p>
        <Link to="/dashboard" className="primary-button inline-flex">
          Volver a proyectos
        </Link>
      </main>
    )
  }

  return (
    <main data-testid="project-page" className="space-y-4">
      <section className="project-head !pt-2">
        <div className="project-title-row flex-wrap gap-3">
          <div>
            <span className="eyebrow">
              <span className="status-dot" />
              {isClosed ? 'PROYECTO CERRADO' : 'PROYECTO ACTIVO'}
              <span className="eyebrow-sep">·</span>
              {members.length} {members.length === 1 ? 'INTEGRANTE' : 'INTEGRANTES'}
              <span className="eyebrow-sep">·</span>
              Tu rol: {isCoordinator ? 'Coordinador' : 'Miembro'}
            </span>
            <h1>{project.name}</h1>
            <p className="project-description">
              Código de invitación:{' '}
              <code className="rounded bg-surface-column px-1.5 py-0.5 text-[11px] font-semibold text-text-main">
                {project.invite_code}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyInviteCode()}
                className="ml-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                <Copy size={11} />
                {copiedCode ? 'Copiado' : 'Copiar código'}
              </button>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isCoordinator && (
              <button
                type="button"
                className="quiet-action whitespace-nowrap"
                onClick={() => setDrawer('invite')}
              >
                <Users size={14} /> Invitar
              </button>
            )}
            <button
              type="button"
              className="quiet-action alert-link whitespace-nowrap"
              onClick={() => setView('Alertas')}
            >
              <Bell size={14} /> Alertas
              {alerts.length > 0 && <span className="alert-count">{alerts.length}</span>}
            </button>
            {isCoordinator && (
              <button
                type="button"
                className="close-project whitespace-nowrap"
                onClick={() => setDrawer('close')}
              >
                <CheckCircle2 size={14} /> Cerrar proyecto
              </button>
            )}
            {!isClosed && isCoordinator && (
              <>
                <button
                  type="button"
                  className="secondary-button inline-flex items-center gap-2 whitespace-nowrap px-[14px] py-[9px] text-[12px] leading-normal"
                  onClick={handlePreviewDelegation}
                >
                  <Sparkles size={14} /> Delegar automáticamente
                </button>
                <button
                  type="button"
                  className="primary-button whitespace-nowrap"
                  onClick={handleOpenCreateTask}
                >
                  <Plus size={14} /> Nueva tarea
                </button>
              </>
            )}
          </div>
        </div>

        <div className="project-meta flex-wrap">
          <div className="progress-copy">
            <span className="progress-label">Progreso</span>
            <strong>
              {doneCount} de {totalCount} <span>tareas hechas</span>
            </strong>
          </div>
          <div className="progress-track">
            <span style={{ width: `${progressPct}%` }} />
          </div>

          <div className="flex flex-wrap items-center gap-2" aria-label="Integrantes del proyecto">
            {memberViews.map((member) => (
              <span
                key={member.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-card px-2 py-0.5 text-[11px] text-text-main"
              >
                {member.avatarUrl ? (
                  <img
                    src={member.avatarUrl}
                    alt={member.displayName}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="avatar">{member.initials}</span>
                )}
                <span>{member.displayName}</span>
                {member.role === 'coordinator' && (
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    Coordinador
                  </span>
                )}
                {member.email && member.email !== member.displayName && (
                  <span className="text-[10px] text-text-muted">({member.email})</span>
                )}
              </span>
            ))}
          </div>

          <div className="meta-spacer" />

          <div className="view-switch" role="tablist" aria-label="Vista del proyecto">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'Tablero'}
              className={view === 'Tablero' ? 'active' : ''}
              onClick={() => setView('Tablero')}
            >
              Tablero
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'Cronograma'}
              className={view === 'Cronograma' ? 'active' : ''}
              onClick={() => setView('Cronograma')}
            >
              Cronograma <span className="readonly">solo lectura</span>
            </button>
          </div>
        </div>
      </section>

      {delegationError && (
        <div
          role="alert"
          className="rounded-card border border-alert-late/25 bg-alert-late-soft px-4 py-3 text-xs font-semibold text-alert-late-text"
        >
          {delegationError}
        </div>
      )}

      {pendingDelegation && (
        <section
          role="region"
          aria-label="Vista previa de delegación automática"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/30 bg-primary/5 p-4 shadow-card"
        >
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-text-main">
              Vista previa de delegación automática
            </h2>
            <p className="text-xs text-text-muted">
              {pendingDelegation.hasDateChanges
                ? 'Se muestran los nuevos responsables y fechas propuestas en el tablero. Guarda para aplicar o cancela para revertir.'
                : 'Se muestran los nuevos responsables propuestos en el tablero. Guarda para aplicar o cancela para revertir.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="primary-button whitespace-nowrap"
              onClick={() => void handleConfirmDelegation()}
            >
              Guardar cambios
            </button>
            <button
              type="button"
              className="secondary-button inline-flex items-center whitespace-nowrap px-[14px] py-[9px] text-[12px]"
              onClick={() => setPendingDelegation(null)}
            >
              Cancelar
            </button>
          </div>
        </section>
      )}

      {view === 'Tablero' && impactAlert && (
        <button
          type="button"
          className="impact-banner"
          onClick={() => {
            const target = normalizedTasks.find((t) => t.id === impactAlert.taskId)
            if (target) handleOpenEditTask(target)
          }}
        >
          <span className="impact-icon">
            <AlertCircle size={15} />
          </span>
          <span>
            <strong>{impactAlert.title}</strong>{' '}
            <span className="banner-detail">— {impactAlert.detail}</span>
          </span>
          <span className="banner-link">
            Ver tarea <ArrowRight size={12} />
          </span>
        </button>
      )}

      {view === 'Tablero' && (
        <KanbanBoard
          tasks={displayedTasks}
          criticalIds={criticalIds}
          isClosed={isClosed}
          canCreateTask={isCoordinator}
          isCoordinator={isCoordinator}
          currentUserName={currentUserName}
          previewChangesByTaskId={previewChangesByTaskId}
          onOpenTask={handleOpenEditTask}
          onCreateTask={handleOpenCreateTask}
          onQuickStatusChange={(task, next) => void handleQuickStatusChange(task, next)}
        />
      )}

      {view === 'Cronograma' && (
        <TimelineView tasks={displayedTasks} onOpenTask={handleOpenEditTask} />
      )}

      {view === 'Alertas' && (
        <AlertsView
          alerts={alerts}
          canReassign={isCoordinator && !isClosed}
          onSelectTask={(taskId) => {
            const target = normalizedTasks.find((t) => t.id === taskId)
            if (target) handleOpenEditTask(target)
          }}
          onBackToBoard={() => setView('Tablero')}
          onRebalance={(suggestion) => void handleRebalance(suggestion)}
          onDismissAlert={handleDismissAlert}
        />
      )}

      {drawer === 'task' && (
        <TaskDrawer
          projectName={project.name}
          task={editingTask}
          allTasks={normalizedTasks}
          members={memberOptions}
          isClosed={isClosed}
          canEditStructure={isCoordinator}
          canEditStatusAndNote={
            isCoordinator ||
            (editingTask !== null && editingTask.owner === currentUser?.full_name)
          }
          onClose={() => {
            setDrawer('none')
            setEditingTask(null)
          }}
          onSave={(draft) => void handleSaveTask(draft)}
          onDelete={(taskId) => void handleDeleteTask(taskId)}
        />
      )}

      {drawer === 'invite' && (
        <InviteDrawer
          projectName={project.name}
          inviteCode={project.invite_code}
          members={memberViews}
          onClose={() => setDrawer('none')}
        />
      )}

      {drawer === 'close' && (
        <CloseProjectDrawer
          projectName={project.name}
          tasks={normalizedTasks}
          memberNames={memberOptions}
          isClosed={isClosed}
          isCoordinator={isCoordinator}
          onClose={() => setDrawer('none')}
          onConfirmClose={() => void handleConfirmClose()}
        />
      )}
    </main>
  )
}
