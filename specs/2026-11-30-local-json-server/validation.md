# Validation: Local Node Server & Plain-Text JSON Persistence

## Automated Checks
- `npm run test` (Vitest) in `sistema/frontend/` passes all domain and UI tests.
- `npm run build` (`tsc && vite build`) in `sistema/frontend/` succeeds with zero errors.

## Live Integration Checks
- Starting `node sistema/server/index.mjs` and `npm run dev` in `sistema/frontend/` allows:
  - Signing in as a user from `usuarios.json`.
  - Creating or joining a project and seeing `proyectos.json` / `integrantes.json` update on disk.
  - Creating, editing, moving, or deleting tasks and seeing `tareas.json` / `dependencias.json` update on disk immediately.
