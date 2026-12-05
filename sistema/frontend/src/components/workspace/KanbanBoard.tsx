import { CalendarDays, Flag, LockKeyhole, MessageSquareText, Plus } from 'lucide-react'
import { dayDistance, formatShortDate, type DomainTask, type TaskStatus } from '../../domain/tasks'

const COLUMNS: { status: TaskStatus; dotClass: string }[] = [
  { status: 'Por hacer', dotClass: 'column-dot' },
  { status: 'En curso', dotClass: 'column-dot teal' },
  { status: 'Bloqueadas', dotClass: 'column-dot' },
  { status: 'Hechas', dotClass: 'column-dot green' },
]

export interface KanbanBoardProps {
  tasks: DomainTask[]
  criticalIds: Set<string>
  isClosed: boolean
  canCreateTask?: boolean
  onOpenTask: (task: DomainTask) => void
  onCreateTask: () => void
  onQuickStatusChange: (task: DomainTask, nextStatus: TaskStatus) => void
}

export function KanbanBoard({
  tasks,
  criticalIds,
  isClosed,
  canCreateTask = true,
  onOpenTask,
  onCreateTask,
  onQuickStatusChange,
}: KanbanBoardProps) {
  const titleById = new Map(tasks.map((task) => [task.id, task.title]))

  return (
    <section className="board" aria-label="Tablero Kanban">
      {COLUMNS.map(({ status, dotClass }) => {
        const columnTasks = tasks.filter((task) => task.status === status)

        return (
          <div key={status} className="board-column">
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
                const isBlocked = task.status === 'Bloqueadas'
                const blockerNames = task.predecessors
                  .map((id) => titleById.get(id))
                  .filter(Boolean)
                  .join(', ')

                return (
                  <article
                    key={task.id}
                    className={`task-card ${isOverdue ? 'task-overdue' : ''}`}
                  >
                    <button
                      type="button"
                      className="task-card-open"
                      onClick={() => onOpenTask(task)}
                    >
                      <div className="task-title-row">
                        <span className="task-title">{task.title}</span>
                        {task.note && (
                          <MessageSquareText
                            size={13}
                            className="note-icon"
                            aria-label="Tiene nota de estado"
                          />
                        )}
                      </div>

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
                          <span className="avatar">{task.initials}</span>
                          <span>{task.owner}</span>
                        </span>
                        <span className={`task-date ${isOverdue ? 'date-late' : ''}`}>
                          <CalendarDays size={11} />
                          {formatShortDate(task.dueDate)}
                        </span>
                      </div>
                    </button>

                    {!isClosed && !isBlocked && (
                      <div className="task-quick-state">
                        <span>Estado</span>
                        <select
                          aria-label={`Cambiar estado de ${task.title}`}
                          value={task.status}
                          onChange={(event) =>
                            onQuickStatusChange(task, event.target.value as TaskStatus)
                          }
                        >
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
