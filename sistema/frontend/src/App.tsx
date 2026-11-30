import { useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import {
  getStoredUser,
  setStoredUser,
  subscribeAuth,
  type LocalUser,
} from './lib/apiClient'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { ProjectPage } from './pages/ProjectPage'

function useAuthSession() {
  const [user, setUser] = useState<LocalUser | null>(() => getStoredUser())

  useEffect(() => {
    setUser(getStoredUser())
    return subscribeAuth(() => {
      setUser(getStoredUser())
    })
  }, [])

  return { user, isLoading: false }
}

interface RouteGuardProps {
  user: LocalUser | null
  isLoading: boolean
  children: ReactNode
}

function RequireAuth({ user, children }: RouteGuardProps) {
  if (!user) return <Navigate to="/login" replace />
  return (
    <AppLayout
      userEmail={user.email}
      onSignOut={() => {
        setStoredUser(null)
      }}
    >
      {children}
    </AppLayout>
  )
}

function PublicOnlyRoute({ user, children }: RouteGuardProps) {
  if (user) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

export function AppRoutes() {
  const { user, isLoading } = useAuthSession()

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute user={user} isLoading={isLoading}>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <RequireAuth user={user} isLoading={isLoading}>
            <DashboardPage />
          </RequireAuth>
        }
      />
      <Route
        path="/projects/:projectId"
        element={
          <RequireAuth user={user} isLoading={isLoading}>
            <ProjectPage />
          </RequireAuth>
        }
      />
      <Route
        path="*"
        element={<Navigate to={user ? '/dashboard' : '/login'} replace />}
      />
    </Routes>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
