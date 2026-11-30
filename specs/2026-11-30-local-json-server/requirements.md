# Requirements: Local Node Server & Plain-Text JSON Persistence
Status: Approved

## Story
As a group member presenting SOEA locally, I want a lightweight Node.js backend that persists users, projects, members, tasks, and dependencies in readable plain-text JSON files (`sistema/data/*.json`), so that the React frontend works 100% offline and table/record updates can be inspected live on disk.

## Scope
**In:**
- Create `sistema/server/index.mjs` using built-in Node modules (`node:http`, `node:fs/promises`, `node:path`, `node:crypto`) listening on port `3001` with CORS and JSON endpoints under `/api/`.
- Create seeded plain-text JSON files under `sistema/data/`:
  - `usuarios.json`
  - `proyectos.json`
  - `integrantes.json`
  - `tareas.json`
  - `dependencias.json`
- Configure Vite dev proxy (`/api` -> `http://localhost:3001`) in `sistema/frontend/vite.config.ts`.
- Create `sistema/frontend/src/lib/apiClient.ts` and connect `App.tsx`, `LoginPage.tsx`, `DashboardPage.tsx`, `CreateOrJoinProject.tsx`, and `ProjectPage.tsx` to the local Node server instead of Supabase.
- Update `specs/tech-stack.md` to reflect local Node + JSON persistence for the prototype demo, and update frontend tests to mock `apiClient` cleanly.

**Out:**
- External SQL databases, Docker, or npm server frameworks (Express/Fastify).
- Cloud OAuth or remote deployment.

## Behavior
- **R1. Normalized JSON tables:** Every write formats the target `.json` file with 2-space indentation (`JSON.stringify(..., null, 2)`) so records are readable live in VS Code.
- **R2. Local Auth:** `LoginPage` lets the user sign in with a local account from `usuarios.json` (defaulting to Ana Torres or choosing a teammate) and stores the active user ID in `localStorage`.
- **R3. Projects & Members:** `DashboardPage` and `CreateOrJoinProject` list, create, and join projects via `/api/projects` and `/api/projects/join`, updating `proyectos.json` and `integrantes.json`.
- **R4. Tasks, Dependencies & Closure:** `ProjectPage` loads and saves tasks (`/api/projects/:id/tasks`, `/api/tasks/:id`, `/api/projects/:id/close`) updating `tareas.json`, `dependencias.json`, and `proyectos.json`, while enforcing `src/domain/tasks.ts` rules.
