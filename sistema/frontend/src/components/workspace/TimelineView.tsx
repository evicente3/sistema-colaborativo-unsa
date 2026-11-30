import { LockKeyhole } from 'lucide-react'
import { dayDistance, formatShortDate, type DomainTask } from '../../domain/tasks'

export interface TimelineViewProps {
  tasks: DomainTask[]
  onOpenTask: (task: DomainTask) => void
}

function toUtcMs(value: string): number | null {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return null
  return Date.UTC(year, month - 1, day)
}

export function TimelineView({ tasks, onOpenTask }: TimelineViewProps) {
  const dated = tasks
    .map((task) => {
      const start = toUtcMs(task.startDate || task.dueDate)
      const end = toUtcMs(task.dueDate || task.startDate)
      return { task, start, end }
    })
    .filter((entry): entry is { task: DomainTask; start: number; end: number } =>
      entry.start !== null && entry.end !== null,
    )

  const minMs = dated.length ? Math.min(...dated.map((d) => d.start)) : Date.UTC(2026, 10, 22)
  const maxMs = dated.length ? Math.max(...dated.map((d) => d.end)) : Date.UTC(2026, 11, 2)
  const spanMs = Math.max(86_400_000, maxMs - minMs + 86_400_000)

  const tickCount = 5
  const ticks = Array.from({ length: tickCount }, (_, index) => {
    const ms = minMs + Math.round((spanMs * index) / (tickCount - 1))
    return new Intl.DateTimeFormat('es', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    })
      .format(new Date(ms))
      .replace('.', '')
  })

  return (
    <section className="timeline-view" aria-label="Cronograma de solo lectura">
      <div className="timeline-top">
        <div>
          <span className="eyebrow">VISTA DE SOLO LECTURA</span>
          <h2>Cronograma</h2>
          <p>Una mirada general a las fechas y dependencias del proyecto.</p>
        </div>
        <span className="readonly-badge">
          <LockKeyhole size={12} /> Solo lectura
        </span>
      </div>

      <div className="timeline-card">
        <div className="timeline-months">
          {ticks.map((label, idx) => (
            <span key={`${label}-${idx}`}>{label}</span>
          ))}
        </div>

        {tasks.length === 0 ? (
          <p className="py-8 text-center text-xs text-text-muted">
            Agrega tareas con fechas para visualizar el cronograma del proyecto.
          </p>
        ) : (
          tasks.map((task) => {
            const start = toUtcMs(task.startDate || task.dueDate) ?? minMs
            const end = Math.max(start, toUtcMs(task.dueDate || task.startDate) ?? start)
            const leftPct = Math.max(0, Math.min(96, ((start - minMs) / spanMs) * 100))
            const widthPct = Math.max(
              6,
              Math.min(100 - leftPct, ((end - start + 86_400_000) / spanMs) * 100),
            )
            const distance = dayDistance(task.dueDate)
            const isLate = task.status !== 'Hechas' && distance !== null && distance < 0
            const isSoon =
              task.status !== 'Hechas' && distance !== null && distance >= 0 && distance <= 2

            let barClass = 'timeline-bar'
            if (task.status === 'Hechas') barClass = 'timeline-bar done'
            else if (task.status === 'Bloqueadas') barClass = 'timeline-bar blocked'
            else if (isLate) barClass = 'timeline-bar late'
            else if (isSoon) barClass = 'timeline-bar amber'

            return (
              <button
                key={task.id}
                type="button"
                className="timeline-row"
                onClick={() => onOpenTask(task)}
              >
                <span className="timeline-task-name">{task.title}</span>
                <span className="timeline-track">
                  <span
                    className={barClass}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  />
                </span>
                <span className="timeline-date">{formatShortDate(task.dueDate)}</span>
              </button>
            )
          })
        )}

        <div className="timeline-key">
          <span>
            <i className="key-dot" /> En curso
          </span>
          <span>
            <i className="key-dot done" /> Hecha
          </span>
          <span>
            <i className="key-dot overdue" /> Vencida
          </span>
          <span>
            <i className="key-dot amber" /> Por vencer
          </span>
          <span>
            <i className="key-dot blocked" /> Bloqueada
          </span>
        </div>
      </div>
    </section>
  )
}
