import { type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

export interface AppLayoutProps {
  children: ReactNode
  userEmail?: string | null
  onSignOut: () => void | Promise<void>
  isSigningOut?: boolean
  signOutError?: string | null
}

function initialsFromEmail(email?: string | null): string {
  if (!email) return 'US'
  const local = email.split('@')[0] ?? 'US'
  const parts = local.split(/[._-]/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return local.slice(0, 2).toUpperCase()
}

export function AppLayout({
  children,
  userEmail,
  onSignOut,
  isSigningOut = false,
  signOutError = null,
}: AppLayoutProps) {
  const location = useLocation()
  const isProjectRoute = location.pathname.startsWith('/projects/')
  const initials = initialsFromEmail(userEmail)

  return (
    <div className="soea-app overview-app">
      <header className="topbar overview-topbar">
        <Link className="brand" to="/dashboard" aria-label="SOEA">
          <span className="brand-mark">S</span>
          <span>SOEA</span>
        </Link>

        <span className="top-divider" />

        <nav className="overview-nav" aria-label="Navegación principal">
          <Link to="/dashboard" className={!isProjectRoute ? 'nav-current' : ''}>
            Proyectos
          </Link>
        </nav>

        <div className="top-actions">
          <details className="profile-menu">
            <summary className="profile-trigger" aria-label="Cuenta de usuario">
              <span className="avatar">{initials}</span>
              {userEmail && <span className="hidden sm:inline">{userEmail}</span>}
              <ChevronDown size={13} />
            </summary>
            <div className="profile-dropdown">
              {userEmail && <span className="profile-dropdown-name">{userEmail}</span>}
              <button
                type="button"
                onClick={() => void onSignOut()}
                disabled={isSigningOut}
              >
                Cerrar sesión
              </button>
            </div>
          </details>
        </div>
      </header>

      {signOutError && (
        <div className="mx-auto max-w-[1278px] px-4 pt-3 sm:px-6">
          <p
            role="alert"
            className="rounded-control bg-alert-late-soft px-3 py-2 text-xs font-semibold text-alert-late-text"
          >
            {signOutError}
          </p>
        </div>
      )}

      <div className="mx-auto w-full max-w-[1278px] px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </div>
    </div>
  )
}
