import { CheckCircle2, Users, X } from 'lucide-react'
import type { DomainTask } from '../../domain/tasks'

export interface CloseProjectDrawerProps {
  projectName: string
  tasks: DomainTask[]
  memberNames: { name: string; initials: string }[]
  isClosed: boolean
  onClose: () => void
  onConfirmClose: () => void
}

export function CloseProjectDrawer({
  projectName,
  tasks,
  memberNames,
  isClosed,
  onClose,
  onConfirmClose,
}: CloseProjectDrawerProps) {
  const total = tasks.length
  const doneCount = tasks.filter((t) => t.status === 'Hechas').length
  const completionPct = total > 0 ? Math.round((doneCount / total) * 100) : 0

  return (
    <>
      <button type="button" className="overlay" aria-label="Cerrar panel" onClick={onClose} />
      <aside className="side-panel" aria-label="Cerrar proyecto y resumen de aportes">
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
              Este resumen es visible solo para el grupo del proyecto. No incluye puntajes ni
              comparaciones.
            </p>
          </div>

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
              <div className="table-head">
                <span>Integrante</span>
                <span>Asignadas</span>
                <span>Completadas</span>
              </div>
              {memberNames.map((member) => {
                const assigned = tasks.filter((t) => t.owner === member.name)
                const completed = assigned.filter((t) => t.status === 'Hechas')
                return (
                  <div key={member.name} className="table-row">
                    <span className="table-member">
                      <span className="avatar">{member.initials}</span>
                      <span>{member.name}</span>
                    </span>
                    <span>{assigned.length}</span>
                    <span>{completed.length}</span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="panel-foot close-foot">
            <button type="button" className="secondary-button" onClick={onClose}>
              Volver al proyecto
            </button>
            {!isClosed && (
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
