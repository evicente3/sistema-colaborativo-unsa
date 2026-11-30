import { useEffect, useState } from 'react'
import { Check, LockKeyhole, Users } from 'lucide-react'
import { apiClient, setStoredUser, type LocalUser } from '../lib/apiClient'

const FALLBACK_USER: LocalUser = {
  id: 'u-ana',
  full_name: 'Ana Torres',
  email: 'ana@unsa.edu.pe',
  initials: 'AT',
}

export function LoginPage() {
  const [users, setUsers] = useState<LocalUser[]>([FALLBACK_USER])
  const [selectedUserId, setSelectedUserId] = useState<string>(FALLBACK_USER.id)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    apiClient
      .listUsers()
      .then((list) => {
        if (!active || list.length === 0) return
        setUsers(list)
        setSelectedUserId(list[0].id)
      })
      .catch(() => {
        // Keep fallback user when server isn't reachable during unit tests or initial load
      })
    return () => {
      active = false
    }
  }, [])

  function handleLocalSignIn() {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const chosen = users.find((u) => u.id === selectedUserId) ?? users[0] ?? FALLBACK_USER
      setStoredUser(chosen)
    } catch {
      setErrorMessage('No se pudo iniciar sesión. Intenta de nuevo.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="soea-app login-app">
      <header className="topbar login-topbar">
        <div className="brand" aria-label="SOEA">
          <span className="brand-mark">S</span>
          <span>SOEA</span>
        </div>
      </header>

      <section className="login-layout">
        <div className="login-story">
          <span className="eyebrow">
            <span className="status-dot" /> COLABORACIÓN CON PROPÓSITO
          </span>
          <h1>El trabajo en equipo, con más claridad.</h1>
          <p>
            Organiza proyectos colaborativos, acuerda próximos pasos y haz seguimiento a cada
            entrega sin perder información.
          </p>
          <div className="login-benefits">
            <span>
              <Check size={14} /> Proyectos, tareas y dependencias en un mismo lugar
            </span>
            <span>
              <Check size={14} /> Bloqueo automático y alertas para anticiparse a retrasos
            </span>
            <span>
              <Check size={14} /> Un espacio compartido y claro para tu equipo
            </span>
          </div>
          <div className="login-proof">
            <div className="proof-avatars">
              <span className="avatar">AT</span>
              <span className="avatar avatar-dr">DR</span>
              <span className="avatar avatar-lv">LV</span>
              <span className="avatar avatar-ml">ML</span>
            </div>
            <span>
              Equipos que organizan buenas ideas
              <br />
              <strong>y las convierten en acciones.</strong>
            </span>
          </div>
        </div>

        <section className="login-card" aria-labelledby="login-title">
          <div className="login-card-brand">
            <span className="brand-mark">S</span>
          </div>
          <span className="eyebrow login-card-eyebrow">BIENVENIDA A SOEA</span>
          <h2 id="login-title">Inicia sesión</h2>
          <p className="login-card-copy">
            Elige una cuenta de usuario local para acceder a tus proyectos y probar el flujo.
          </p>

          <div className="field mb-3 text-left">
            <label htmlFor="local-user-select">Cuenta de demostración</label>
            <select
              id="local-user-select"
              value={selectedUserId}
              onChange={(event) => setSelectedUserId(event.target.value)}
            >
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.full_name} ({user.email})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleLocalSignIn}
            disabled={isLoading}
            className="google-button disabled:opacity-60"
          >
            <span className="google-g" aria-hidden="true">
              G
            </span>
            <span>{isLoading ? 'Conectando...' : 'Iniciar sesión con Google'}</span>
          </button>

          {errorMessage && (
            <p
              role="alert"
              className="mt-4 rounded-control bg-alert-late-soft px-3 py-2 text-xs font-semibold text-alert-late-text"
            >
              {errorMessage}
            </p>
          )}

          <p className="login-demo">
            <LockKeyhole size={12} /> Modo local: conectado al servidor Node y archivos JSON en{' '}
            <code>sistema/data/</code>.
          </p>
          <div className="login-privacy">
            <Users size={13} /> Tus proyectos solo son visibles para sus integrantes.
          </div>
        </section>
      </section>

      <footer className="login-footer">
        <span>© SOEA · Sistema Colaborativo</span>
        <span>UNSA · EPIS 2026</span>
      </footer>
    </main>
  )
}
