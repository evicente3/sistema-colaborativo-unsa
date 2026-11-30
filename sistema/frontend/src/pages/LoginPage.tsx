import { useState } from 'react'
import { Check, LockKeyhole, Users } from 'lucide-react'
import { isDemoMode, setDemoSignedIn } from '../lib/demoData'
import { supabase } from '../lib/supabaseClient'

const CANCELLED_ERROR_CODES = ['popup_closed_by_user', 'access_denied', 'cancelled']

function isCancelledAuthError(message: string): boolean {
  const normalized = message.toLowerCase()
  return CANCELLED_ERROR_CODES.some((code) => normalized.includes(code))
}

export function LoginPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleGoogleSignIn() {
    if (isDemoMode) {
      setDemoSignedIn(true)
      return
    }
    setIsLoading(true)
    setErrorMessage(null)

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      })

      if (error && !isCancelledAuthError(error.message)) {
        setErrorMessage('No se pudo iniciar sesión. Intenta de nuevo.')
      }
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
            Accede a tus proyectos y organiza el trabajo con tu equipo.
          </p>

          <button
            type="button"
            onClick={handleGoogleSignIn}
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
            <LockKeyhole size={12} /> Acceso seguro con tu cuenta de Google.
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
