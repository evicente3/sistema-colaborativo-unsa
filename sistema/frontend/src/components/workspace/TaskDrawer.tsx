import { useMemo, useState, type FormEvent } from 'react'
import { ChevronDown, LockKeyhole, X } from 'lucide-react'
import {
  suggestOptimalAssignee,
  validateTaskDates,
  wouldCreateCycle,
  type DomainTask,
  type TaskStatus,
} from '../../domain/tasks'

export interface MemberOption {
  name: string
  initials: string
}

export interface TaskDrawerProps {
  projectName: string
  task: DomainTask | null
  allTasks: DomainTask[]
  members: MemberOption[]
  isClosed: boolean
  canEditStructure?: boolean
  canEditStatusAndNote?: boolean
  onClose: () => void
  onSave: (draft: Omit<DomainTask, 'id'> & { id?: string }) => void
  onDelete?: (taskId: string) => void
}

function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`
}

export function TaskDrawer({
  projectName,
  task,
  allTasks,
  members,
  isClosed,
  canEditStructure = true,
  canEditStatusAndNote = true,
  onClose,
  onSave,
  onDelete,
}: TaskDrawerProps) {
  const isEditing = Boolean(task)
  const structureLocked = isClosed || !canEditStructure
  const statusLocked = isClosed || !canEditStatusAndNote
  const initialOwner = isEditing
    ? task && task.assignee_id !== null && task.owner && task.owner !== 'Sin asignar'
      ? task.owner
      : ''
    : '__AUTO__'

  const [title, setTitle] = useState(task?.title ?? '')
  const [owner, setOwner] = useState(initialOwner)
  const [startDate, setStartDate] = useState(task?.startDate ?? todayIso())
  const [dueDate, setDueDate] = useState(task?.dueDate ?? todayIso())
  const [durationDays, setDurationDays] = useState<string>(String(task?.durationDays ?? 1))
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'Por hacer')
  const [predecessors, setPredecessors] = useState<string[]>(task?.predecessors ?? [])
  const [note, setNote] = useState(task?.note ?? '')
  const [error, setError] = useState<string | null>(null)

  const optimalMember = useMemo(
    () =>
      suggestOptimalAssignee(
        {
          startDate,
          dueDate,
          durationDays: Number(durationDays) >= 1 ? Number(durationDays) : 1,
          predecessors,
          status,
        },
        allTasks,
        members.map((m) => m.name),
      ),
    [startDate, dueDate, durationDays, predecessors, status, allTasks, members],
  )

  const hasUnfinishedPred = predecessors.some(
    (predId) => allTasks.find((candidate) => candidate.id === predId)?.status !== 'Hechas',
  )

  const togglePredecessor = (predId: string) => {
    setError(null)
    setPredecessors((prev) => {
      const next = prev.includes(predId) ? prev.filter((id) => id !== predId) : [...prev, predId]
      // Suggest latest predecessor dueDate as startDate when adding a predecessor
      if (!prev.includes(predId)) {
        const predDates = next
          .map((id) => allTasks.find((item) => item.id === id)?.dueDate)
          .filter((d): d is string => Boolean(d))
          .sort()
        const latestPredDue = predDates[predDates.length - 1]
        if (latestPredDue && latestPredDue > startDate) {
          setStartDate(latestPredDue)
          if (latestPredDue > dueDate) setDueDate(latestPredDue)
        }
      }
      return next
    })
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!title.trim()) {
      setError('Escribe un título para la tarea antes de guardarla.')
      return
    }
    const parsedDuration = Number(durationDays)
    if (!Number.isInteger(parsedDuration) || parsedDuration < 1) {
      setError('La duración estimada debe ser un número entero de al menos 1 día.')
      return
    }
    const dateError = validateTaskDates(startDate, dueDate)
    if (dateError) {
      setError(dateError)
      return
    }
    if (task && wouldCreateCycle(allTasks, task.id, predecessors)) {
      setError('Esta predecesora crearía una dependencia circular. Elige otra tarea.')
      return
    }

    const resolvedOwnerName =
      owner === '__AUTO__' ? optimalMember?.memberName ?? '' : owner
    const chosenMember = resolvedOwnerName
      ? members.find((m) => m.name === resolvedOwnerName)
      : undefined
    const effectiveStatus: TaskStatus = hasUnfinishedPred
      ? 'Bloqueadas'
      : status === 'Bloqueadas'
        ? 'Por hacer'
        : status

    onSave({
      id: task?.id,
      title: title.trim(),
      assignee_id: chosenMember ? undefined : null,
      owner: chosenMember ? chosenMember.name : 'Sin asignar',
      initials: chosenMember ? chosenMember.initials : '—',
      startDate,
      dueDate,
      durationDays: parsedDuration,
      status: effectiveStatus,
      predecessors,
      note: note.trim(),
    })
  }

  const availablePredecessors = allTasks.filter((candidate) => candidate.id !== task?.id)

  return (
    <>
      <button type="button" className="overlay" aria-label="Cerrar panel" onClick={onClose} />
      <aside className="side-panel" aria-label={isEditing ? 'Editar tarea' : 'Nueva tarea'}>
        <div className="panel-header">
          <div>
            <span className="panel-kicker">{projectName.toUpperCase()}</span>
            <h2>{isEditing ? 'Editar tarea' : 'Nueva tarea'}</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Cerrar" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form className="panel-body" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="task-title">Título</label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ej. Preparar lista de materiales"
              disabled={structureLocked}
            />
          </div>

          <div className="field">
            <label htmlFor="task-owner">Responsable</label>
            <div className="select-wrap">
              <select
                id="task-owner"
                value={owner}
                onChange={(event) => setOwner(event.target.value)}
                disabled={structureLocked}
              >
                {!isEditing && (
                  <option value="__AUTO__">Automático (Óptimo)</option>
                )}
                <option value="">Sin asignar</option>
                {members.map((member) => (
                  <option key={member.name} value={member.name}>
                    {member.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} />
            </div>
            {owner === '__AUTO__' && optimalMember && (
              <p className="mt-1 text-xs font-medium text-text-muted">
                Se asignará automáticamente a <strong>{optimalMember.memberName}</strong> ({optimalMember.load.toFixed(1)} pts pendientes)
              </p>
            )}
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="task-start">Fecha de inicio</label>
              <input
                id="task-start"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                disabled={structureLocked}
              />
            </div>

            <div className="field">
              <label htmlFor="task-due">Fecha límite</label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                disabled={structureLocked}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="task-duration">Duración estimada (días)</label>
            <input
              id="task-duration"
              type="number"
              min={1}
              step={1}
              value={durationDays}
              onChange={(event) => setDurationDays(event.target.value)}
              disabled={structureLocked}
            />
          </div>

          <div className="field">
            <label htmlFor="task-status">Estado</label>
            {hasUnfinishedPred ? (
              <div className="readonly-message">
                <LockKeyhole size={13} />
                <span>Bloqueada automáticamente hasta que terminen sus predecesoras.</span>
              </div>
            ) : (
              <div className="select-wrap">
                <select
                  id="task-status"
                  value={status === 'Bloqueadas' ? 'Por hacer' : status}
                  onChange={(event) => setStatus(event.target.value as TaskStatus)}
                  disabled={statusLocked}
                >
                  <option value="Por hacer">Por hacer</option>
                  <option value="En curso">En curso</option>
                  {isEditing && <option value="Hechas">Hechas</option>}
                </select>
                <ChevronDown size={14} />
              </div>
            )}
          </div>

          <fieldset className="dependency-field">
            <legend>Tareas predecesoras</legend>
            {availablePredecessors.length === 0 ? (
              <p className="field-hint">Aún no hay otras tareas para enlazar.</p>
            ) : (
              <div className="dependency-list">
                {availablePredecessors.map((candidate) => (
                  <label key={candidate.id} className="dependency-option">
                    <input
                      type="checkbox"
                      checked={predecessors.includes(candidate.id)}
                      onChange={() => togglePredecessor(candidate.id)}
                      disabled={structureLocked}
                    />
                    <span>{candidate.title}</span>
                    <small>{candidate.status}</small>
                  </label>
                ))}
              </div>
            )}
            <p className="field-hint mt-1.5">
              <LockKeyhole size={11} /> No se permiten dependencias circulares.
            </p>
          </fieldset>

          <div className="field">
            <label htmlFor="task-note">
              Nota de estado <span className="optional">· opcional</span>
            </label>
            <textarea
              id="task-note"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Solicita apoyo o explica un cambio de plazo..."
              disabled={statusLocked}
            />
            <p className="field-hint">
              {!canEditStructure && canEditStatusAndNote
                ? 'Como integrante, puedes actualizar el estado y la nota de tus tareas asignadas.'
                : !canEditStatusAndNote
                  ? 'Solo lectura: solo el coordinador o la persona asignada puede editar esta tarea.'
                  : 'Visible para el equipo del proyecto.'}
            </p>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="panel-foot">
            {isEditing && onDelete && !structureLocked && (
              <button
                type="button"
                className="danger-button"
                onClick={() => onDelete(task!.id)}
              >
                Eliminar
              </button>
            )}
            <button type="button" className="secondary-button" onClick={onClose}>
              Cancelar
            </button>
            {!statusLocked && (
              <button type="submit" className="primary-button">
                Guardar cambios
              </button>
            )}
          </div>
        </form>
      </aside>
    </>
  )
}
