import { AlertTriangle, CheckCircle2, Users, X } from 'lucide-react'
import { taskDurationDays, type DomainTask } from '../../domain/tasks'

export interface CloseProjectDrawerProps {
  projectName: string
  tasks: DomainTask[]
  memberNames: { name: string; initials: string }[]
  isClosed: boolean
  isCoordinator?: boolean
  onClose: () => void
  onConfirmClose: () => void
}

export function CloseProjectDrawer({
  projectName,
  tasks,
  memberNames,
  isClosed,
  isCoordinator = false,
  onClose,
  onConfirmClose,
}: CloseProjectDrawerProps) {
  const total = tasks.length
  const doneCount = tasks.filter((t) => t.status === 'Hechas').length
  const completionPct = total > 0 ? Math.round((doneCount / total) * 100) : 0

  return (
    <>
      <button type="button" className="overlay !z-40" aria-label="Cerrar panel" onClick={onClose} />
      <aside className="side-panel !z-50" aria-label="Cerrar proyecto y resumen de aportes">
        <div className="panel-header">
          <div>
            <span className="panel-kicker">{projectName.toUpperCase()}</span>
            <h2>Cerrar proyecto y resumen de aportes</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Cerrar" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="panel-body close-body">
          <div className="close-notice">
            <Users size={16} />
            <p>
              Resumen transparente de carga y cumplimiento del equipo, visible solo para el grupo del
              proyecto.
            </p>
          </div>

          {!isClosed && completionPct < 100 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-card border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
              <p className="leading-relaxed">
                El progreso es menor al 100% ({total - doneCount} tareas sin completar). Si cierras
                el proyecto ahora, quedará en modo de solo lectura.
              </p>
            </div>
          )}

          <div className="completion-card">
            <span className="field-label">PROYECTO COMPLETADO</span>
            <div className="completion-number">
              {completionPct}
              <span>%</span>
            </div>
            <div className="completion-track">
              <span style={{ width: `${completionPct}%` }} />
            </div>
            <p>
              {doneCount} de {total} tareas completadas
            </p>
          </div>

          <div>
            <div className="member-heading mb-2.5">
              <h3>Resumen de aportes</h3>
              <span>Por integrante</span>
            </div>
            <div className="contribution-table">
              <div className="table-head grid !grid-cols-[1fr_110px_110px] items-center">
                <span>Integrante</span>
                <span className="text-center">Asignadas</span>
                <span className="text-center">Completadas</span>
              </div>
              {memberNames.map((member) => {
                const assigned = tasks.filter((t) => t.owner === member.name)
                const completed = assigned.filter((t) => t.status === 'Hechas')
                const assignedDays = assigned.reduce((sum, t) => sum + taskDurationDays(t), 0)
                const completedDays = completed.reduce((sum, t) => sum + taskDurationDays(t), 0)
                return (
                  <div
                    key={member.name}
                    className="table-row grid !grid-cols-[1fr_110px_110px] items-center"
                  >
                    <span className="table-member min-w-0 truncate">
                      <span className="avatar">{member.initials}</span>
                      <span className="truncate">{member.name}</span>
                    </span>
                    <span className="text-center tabular-nums">
                      {assigned.length} · {assignedDays}d
                    </span>
                    <span className="text-center tabular-nums">
                      {completed.length} · {completedDays}d
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="panel-foot close-foot">
            <button type="button" className="secondary-button" onClick={onClose}>
              Volver al proyecto
            </button>
            {!isClosed && isCoordinator && (
              <button type="button" className="primary-button" onClick={onConfirmClose}>
                <CheckCircle2 size={14} /> Cerrar proyecto
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}
