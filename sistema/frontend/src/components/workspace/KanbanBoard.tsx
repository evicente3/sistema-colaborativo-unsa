import { CalendarDays, Flag, LockKeyhole, MessageSquareText, Plus, Sparkles } from 'lucide-react'
import {
  dayDistance,
  formatShortDate,
  taskDurationDays,
  type DomainTask,
  type TaskStatus,
} from '../../domain/tasks'

const COLUMNS: { status: TaskStatus; dotClass: string; columnClass: string }[] = [
  {
    status: 'Por hacer',
    dotClass: 'column-dot !bg-[#92968e]',
    columnClass: '!rounded-sm !border !border-[#e5e2dc] !bg-[#f5f4f0]',
  },
  {
    status: 'En curso',
    dotClass: 'column-dot !bg-[#0d766e]',
    columnClass: '!rounded-sm !border !border-[#e5e2dc] !bg-[#0d766e]/[0.07]',
  },
  {
    status: 'Bloqueadas',
    dotClass: 'column-dot !bg-[#c7c3bc]',
    columnClass: '!rounded-sm !border !border-[#e5e2dc] !bg-[#c7c3bc]/[0.08]',
  },
  {
    status: 'Hechas',
    dotClass: 'column-dot !bg-[#769682]',
    columnClass: '!rounded-sm !border !border-[#e5e2dc] !bg-[#769682]/[0.08]',
  },
]

export interface PreviewTaskChange {
  ownerChanged: boolean
  dateChanged: boolean
}

export interface KanbanBoardProps {
  tasks: DomainTask[]
  criticalIds: Set<string>
  isClosed: boolean
  canCreateTask?: boolean
  isCoordinator?: boolean
  currentUserName?: string
  previewChangesByTaskId?: Map<string, PreviewTaskChange>
  onOpenTask: (task: DomainTask) => void
  onCreateTask: () => void
  onQuickStatusChange: (task: DomainTask, nextStatus: TaskStatus) => void
}

export function KanbanBoard({
  tasks,
  criticalIds,
  isClosed,
  canCreateTask = true,
  isCoordinator = false,
  currentUserName = '',
  previewChangesByTaskId,
  onOpenTask,
  onCreateTask,
  onQuickStatusChange,
}: KanbanBoardProps) {
  const taskById = new Map(tasks.map((task) => [task.id, task]))

  return (
    <section className="board" aria-label="Tablero Kanban">
      {COLUMNS.map(({ status, dotClass, columnClass }) => {
        const columnTasks = tasks.filter((task) => task.status === status)

        return (
          <div key={status} className={`board-column ${columnClass}`}>
            <div className="column-heading">
              <span className={dotClass} />
              <h2>{status}</h2>
              <span className="column-count">{columnTasks.length}</span>
            </div>

            <div className="task-stack">
              {columnTasks.map((task) => {
                const distance = dayDistance(task.dueDate)
                const isOverdue = task.status !== 'Hechas' && distance !== null && distance < 0
                const isDueSoon =
                  task.status !== 'Hechas' && distance !== null && distance >= 0 && distance <= 2
                const hasUnfinishedPredecessor = task.predecessors.some(
                  (predId) => taskById.get(predId)?.status !== 'Hechas',
                )
                const isBlocked = task.status === 'Bloqueadas' || hasUnfinishedPredecessor
                const canChangeStatus =
                  !isClosed && !isBlocked && (isCoordinator || task.owner === currentUserName)
                const previewChange = previewChangesByTaskId?.get(task.id)
                const blockerNames = task.predecessors
                  .map((id) => taskById.get(id)?.title)
                  .filter(Boolean)
                  .join(', ')

                return (
                  <article
                    key={task.id}
                    className={`task-card ${isOverdue ? 'task-overdue' : ''} ${
                      previewChange ? '!border-primary/60 ring-1 ring-primary/25' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="task-card-open"
                      onClick={() => onOpenTask(task)}
                    >
                      <div className="task-title-row">
                        <span className="task-title">{task.title}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="rounded bg-surface-column px-1.5 py-0.5 text-[9px] font-semibold text-text-muted"
                            title="Esfuerzo estimado"
                          >
                            {taskDurationDays(task)}d
                          </span>
                          {task.note && (
                            <MessageSquareText
                              size={13}
                              className="note-icon"
                              aria-label="Tiene nota de estado"
                            />
                          )}
                        </div>
                      </div>

                      {previewChange && (
                        <span className="mt-2 inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-semibold text-primary">
                          <Sparkles size={10} />
                          {previewChange.ownerChanged && previewChange.dateChanged
                            ? 'Reasignada · Fecha ajustada'
                            : previewChange.ownerChanged
                              ? 'Reasignada'
                              : 'Fecha ajustada'}
                        </span>
                      )}

                      {criticalIds.has(task.id) && (
                        <span className="critical-tag">
                          <Flag size={10} /> Ruta crítica
                        </span>
                      )}

                      {isOverdue && (
                        <span className="task-status status-red">Plazo vencido</span>
                      )}

                      {!isOverdue && isDueSoon && (
                        <span className="task-status status-amber">Por vencer</span>
                      )}

                      {isBlocked && blockerNames && (
                        <div className="blocked-reason">
                          <LockKeyhole size={11} />
                          <span>
                            Espera a: <strong>{blockerNames}</strong>
                          </span>
                        </div>
                      )}

                      <div className="task-meta">
                        <span className="owner">
                          {task.assignee_id === null ||
                          (task.assignee_id === undefined &&
                            (!task.owner || task.owner === 'Sin asignar')) ? (
                            <span className="rounded bg-surface-column px-1.5 py-0.5 text-[9px] font-medium text-text-muted">
                              Sin asignar
                            </span>
                          ) : (
                            <>
                              <span className="avatar">
                                {task.initials || task.owner.slice(0, 2).toUpperCase()}
                              </span>
                              <span>{task.owner}</span>
                            </>
                          )}
                        </span>
                        <span className={`task-date ${isOverdue ? 'date-late' : ''}`}>
                          <CalendarDays size={11} />
                          {formatShortDate(task.dueDate)}
                        </span>
                      </div>
                    </button>

                    {!isClosed && (
                      <div className="task-quick-state">
                        <span>Estado</span>
                        <select
                          aria-label={`Cambiar estado de ${task.title}`}
                          value={isBlocked ? 'Bloqueadas' : task.status}
                          disabled={!canChangeStatus}
                          className="disabled:cursor-not-allowed disabled:opacity-60"
                          onChange={(event) =>
                            onQuickStatusChange(task, event.target.value as TaskStatus)
                          }
                        >
                          {isBlocked && <option value="Bloqueadas">Bloqueadas</option>}
                          <option value="Por hacer">Por hacer</option>
                          <option value="En curso">En curso</option>
                          <option value="Hechas">Hechas</option>
                        </select>
                      </div>
                    )}
                  </article>
                )
              })}

              {status === 'Por hacer' && !isClosed && canCreateTask && (
                <button type="button" className="add-card" onClick={onCreateTask}>
                  <Plus size={13} /> Añadir tarea
                </button>
              )}
            </div>
          </div>
        )
      })}
    </section>
  )
}
