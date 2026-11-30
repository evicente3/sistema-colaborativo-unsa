import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowRight, Bell, CheckCircle2, Copy, Plus, Users } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { AlertsView } from '../components/workspace/AlertsView'
import { CloseProjectDrawer } from '../components/workspace/CloseProjectDrawer'
import { InviteDrawer } from '../components/workspace/InviteDrawer'
import { KanbanBoard } from '../components/workspace/KanbanBoard'
import { TaskDrawer } from '../components/workspace/TaskDrawer'
import { TimelineView } from '../components/workspace/TimelineView'
import {
  buildProjectAlerts,
  computeCriticalPathIds,
  normalizeTasks,
  type DomainTask,
  type TaskStatus,
} from '../domain/tasks'
import { DEMO_MEMBERS, DEMO_PROJECTS, DEMO_TASKS, isDemoMode } from '../lib/demoData'
import { supabase } from '../lib/supabaseClient'

interface ProjectDetails {
  id: string
  name: string
  invite_code: string
}

interface ProjectMember {
  user_id: string
  email: string | null
  full_name: string | null
  avatar_url: string | null
  joined_at: string
}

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
  const [project, setProject] = useState<ProjectDetails | null>(null)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState(false)

  const [view, setView] = useState<WorkspaceView>('Tablero')
  const [drawer, setDrawer] = useState<ActiveDrawer>('none')
  const [editingTask, setEditingTask] = useState<DomainTask | null>(null)
  const [tasks, setTasks] = useState<DomainTask[]>([])
  const [isClosed, setIsClosed] = useState(false)

  const loadProject = useCallback(async () => {
    if (!projectId) {
      setIsLoading(false)
      return
    }

    if (isDemoMode) {
      const found =
        DEMO_PROJECTS.find((p) => p.id === projectId) ?? {
          id: projectId,
          name: 'Proyecto demo',
          invite_code: 'SOEA-DEMO',
        }
      setProject(found)
      setMembers(DEMO_MEMBERS)
      setTasks(DEMO_TASKS[projectId] ?? [])
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setErrorMessage(null)

    try {
      const [projectResult, membersResult] = await Promise.all([
        supabase
          .from('projects')
          .select('id, name, invite_code')
          .eq('id', projectId)
          .maybeSingle(),
        supabase.rpc('get_project_members', { p_project_id: projectId }),
      ])

      if (projectResult.error) {
        setErrorMessage('No se pudo cargar el proyecto. Intenta de nuevo.')
        return
      }

      if (!projectResult.data) {
        setProject(null)
        setMembers([])
        return
      }

      if (membersResult.error) {
        setErrorMessage('No se pudo cargar el proyecto. Intenta de nuevo.')
        return
      }

      setProject(projectResult.data)
      setMembers((membersResult.data as ProjectMember[] | null) ?? [])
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
  const alerts = useMemo(() => buildProjectAlerts(normalizedTasks), [normalizedTasks])
  const impactAlert = alerts.find((a) => a.label === 'Retraso con impacto' && (a.impact ?? 0) > 0)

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

  const doneCount = normalizedTasks.filter((t) => t.status === 'Hechas').length
  const totalCount = normalizedTasks.length
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0

  const handleOpenCreateTask = () => {
    setEditingTask(null)
    setDrawer('task')
  }

  const handleOpenEditTask = (task: DomainTask) => {
    setEditingTask(task)
    setDrawer('task')
  }

  const handleSaveTask = (draft: Omit<DomainTask, 'id'> & { id?: string }) => {
    setTasks((current) => {
      const id = draft.id ?? `task-${Date.now()}`
      const nextTask: DomainTask = { ...draft, id }
      const updated = draft.id
        ? current.map((item) => (item.id === id ? nextTask : item))
        : [...current, nextTask]
      return normalizeTasks(updated)
    })
    setDrawer('none')
    setEditingTask(null)
  }

  const handleDeleteTask = (taskId: string) => {
    setTasks((current) =>
      normalizeTasks(
        current
          .filter((item) => item.id !== taskId)
          .map((item) => ({
            ...item,
            predecessors: item.predecessors.filter((pred) => pred !== taskId),
          })),
      ),
    )
    setDrawer('none')
    setEditingTask(null)
  }

  const handleQuickStatusChange = (task: DomainTask, nextStatus: TaskStatus) => {
    setTasks((current) =>
      normalizeTasks(
        current.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)),
      ),
    )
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
            <button
              type="button"
              className="quiet-action"
              onClick={() => setDrawer('invite')}
            >
              <Users size={14} /> Invitar
            </button>
            <button
              type="button"
              className="quiet-action alert-link"
              onClick={() => setView('Alertas')}
            >
              <Bell size={14} /> Alertas
              {alerts.length > 0 && <span className="alert-count">{alerts.length}</span>}
            </button>
            <button
              type="button"
              className="close-project"
              onClick={() => setDrawer('close')}
            >
              <CheckCircle2 size={14} /> Cerrar proyecto
            </button>
            {!isClosed && (
              <button type="button" className="primary-button" onClick={handleOpenCreateTask}>
                <Plus size={14} /> Nueva tarea
              </button>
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
          tasks={normalizedTasks}
          criticalIds={criticalIds}
          isClosed={isClosed}
          onOpenTask={handleOpenEditTask}
          onCreateTask={handleOpenCreateTask}
          onQuickStatusChange={handleQuickStatusChange}
        />
      )}

      {view === 'Cronograma' && (
        <TimelineView tasks={normalizedTasks} onOpenTask={handleOpenEditTask} />
      )}

      {view === 'Alertas' && (
        <AlertsView
          alerts={alerts}
          onSelectTask={(taskId) => {
            const target = normalizedTasks.find((t) => t.id === taskId)
            if (target) handleOpenEditTask(target)
          }}
          onBackToBoard={() => setView('Tablero')}
        />
      )}

      {drawer === 'task' && (
        <TaskDrawer
          projectName={project.name}
          task={editingTask}
          allTasks={normalizedTasks}
          members={memberOptions}
          isClosed={isClosed}
          onClose={() => {
            setDrawer('none')
            setEditingTask(null)
          }}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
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
          onClose={() => setDrawer('none')}
          onConfirmClose={() => {
            setIsClosed(true)
            setDrawer('none')
          }}
        />
      )}
    </main>
  )
}
