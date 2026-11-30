import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, CalendarDays, FolderKanban, Search, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CreateOrJoinProject } from '../components/CreateOrJoinProject'
import { formatShortDate } from '../domain/tasks'
import { DEMO_PROJECTS, isDemoMode } from '../lib/demoData'
import { supabase } from '../lib/supabaseClient'

export interface ProjectSummary {
  id: string
  name: string
  invite_code: string
  created_at: string
}

export function DashboardPage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const loadProjects = useCallback(async () => {
    if (isDemoMode) {
      setProjects(DEMO_PROJECTS)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setErrorMessage(null)

    try {
      const { data, error } = await supabase
        .from('projects')
        .select('id, name, invite_code, created_at')
        .order('created_at', { ascending: false })

      if (error) {
        setErrorMessage('No se pudieron cargar tus proyectos. Intenta de nuevo.')
        return
      }

      setProjects(data ?? [])
    } catch {
      setErrorMessage('No se pudieron cargar tus proyectos. Intenta de nuevo.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  const visibleProjects = useMemo(
    () =>
      projects.filter((project) =>
        project.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [projects, search],
  )

  return (
    <main data-testid="dashboard-page" className="space-y-8">
      <section className="projects-welcome">
        <div>
          <span className="eyebrow">
            <span className="status-dot" /> ESPACIO DE TRABAJO
          </span>
          <h1>Tus proyectos</h1>
          <p>Entra a un espacio compartido o crea uno nuevo para tu grupo.</p>
        </div>
      </section>

      <section className="projects-summary" aria-label="Resumen de proyectos">
        <div>
          <span className="summary-number">{projects.length}</span>
          <span>{projects.length === 1 ? 'proyecto' : 'proyectos'}</span>
        </div>
        <div className="summary-right">
          <span className="summary-live-dot" />
          <span>Espacios colaborativos activos</span>
        </div>
      </section>

      {isLoading && (
        <div className="rounded-card border border-border bg-surface-card p-6 text-sm font-semibold text-text-muted shadow-card">
          Cargando proyectos...
        </div>
      )}

      {!isLoading && errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-alert-late/25 bg-alert-late-soft p-4 text-alert-late-text"
        >
          <p className="text-sm font-semibold">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void loadProjects()}
            className="secondary-button"
          >
            Reintentar
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && projects.length === 0 && (
        <div className="projects-empty">
          <FolderKanban size={24} className="mx-auto" />
          <h2>Aún no perteneces a ningún proyecto.</h2>
          <p>Crea un proyecto nuevo o únete con un código de invitación abajo.</p>
        </div>
      )}

      {!isLoading && !errorMessage && projects.length > 0 && (
        <>
          <div className="projects-tools">
            <label className="project-search" aria-label="Buscar proyectos">
              <Search size={14} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar proyectos..."
              />
            </label>
            <div className="project-filter">
              <SlidersHorizontal size={13} />
              <span>Todos los proyectos</span>
            </div>
            <span className="sort-label">Ordenados por creación reciente</span>
          </div>

          {visibleProjects.length === 0 ? (
            <div className="projects-empty">
              <FolderKanban size={22} className="mx-auto" />
              <h2>No hay proyectos que coincidan con tu búsqueda</h2>
              <p>Prueba con otro nombre o limpia el buscador.</p>
            </div>
          ) : (
            <ul className="projects-grid">
              {visibleProjects.map((project) => (
                <li key={project.id} className="project-card">
                  <div className="project-card-top">
                    <span className="project-state state-active">
                      <i /> En curso
                    </span>
                  </div>
                  <h2>{project.name}</h2>
                  <p className="project-card-description">
                    Espacio compartido para coordinar tareas, dependencias y plazos del equipo.
                  </p>
                  <div className="project-card-meta">
                    <span>
                      <CalendarDays size={12} /> Creado {formatShortDate(project.created_at.slice(0, 10))}
                    </span>
                  </div>
                  <div className="project-card-footer">
                    <span className="text-[10px] text-text-muted">Código disponible dentro</span>
                    <Link to={`/projects/${project.id}`} className="project-open-link">
                      Abrir proyecto <ArrowRight size={13} />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <CreateOrJoinProject />
    </main>
  )
}
