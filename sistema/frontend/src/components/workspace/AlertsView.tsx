import { AlertCircle, ArrowRight, Bell, Clock3, SlidersHorizontal } from 'lucide-react'
import type { DomainAlert } from '../../domain/tasks'

export interface AlertsViewProps {
  alerts: DomainAlert[]
  onSelectTask: (taskId: string) => void
  onBackToBoard: () => void
}

export function AlertsView({ alerts, onSelectTask, onBackToBoard }: AlertsViewProps) {
  return (
    <section className="alerts-view" aria-label="Alertas del proyecto">
      <div className="subpage-head">
        <div>
          <span className="eyebrow">SEGUIMIENTO DEL PROYECTO</span>
          <h2>Alertas del proyecto</h2>
          <p>Señales calculadas al ingresar para anticiparse a retrasos y cuellos de botella.</p>
        </div>
        <span className="alerts-total">
          <Bell size={12} /> {alerts.length} {alerts.length === 1 ? 'alerta activa' : 'alertas activas'}
        </span>
      </div>

      {alerts.length === 0 ? (
        <div className="projects-empty">
          <h2>Todo marcha al día</h2>
          <p>No hay retrasos, tareas próximas a vencer ni acumulaciones activas.</p>
          <button type="button" className="text-link mx-auto" onClick={onBackToBoard}>
            Volver al tablero <ArrowRight size={12} />
          </button>
        </div>
      ) : (
        <div className="alert-list">
          {alerts.map((alert) => {
            const isRed = alert.label === 'Retraso con impacto'
            return (
              <article
                key={alert.id}
                className={`alert-card ${isRed ? 'red-alert' : 'amber-alert'}`}
              >
                <div className="alert-card-icon">
                  {isRed ? (
                    <AlertCircle size={17} />
                  ) : alert.label === 'Por vencer' ? (
                    <Clock3 size={17} />
                  ) : (
                    <SlidersHorizontal size={17} />
                  )}
                </div>
                <div className="alert-card-content">
                  <div className="alert-card-title">
                    <span className={`semantic-pill ${isRed ? 'red-pill' : 'amber-pill'}`}>
                      {alert.label}
                    </span>
                    <span className="alert-time">{alert.dateLabel}</span>
                  </div>
                  <h3>{alert.title}</h3>
                  <p>{alert.detail}</p>
                  {alert.taskId && (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => onSelectTask(alert.taskId!)}
                    >
                      Ver tarea <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
