# Plan: Local Node Server & Plain-Text JSON Persistence

## Steps
1. **Update Constitution (`specs/tech-stack.md`):** Document the local Node.js + plain-text JSON persistence (`sistema/server/` + `sistema/data/*.json`) alongside the repository abstraction.
2. **Seed Data (`sistema/data/`):** Create `usuarios.json`, `proyectos.json`, `integrantes.json`, `tareas.json`, and `dependencias.json` with realistic Spanish demo data ("Jornada de voluntariado", "Huerto comunitario").
3. **Node Server (`sistema/server/index.mjs`):**
   - Implement REST endpoints:
     - `GET /api/users`
     - `GET /api/projects?userId=...`
     - `POST /api/projects`
     - `POST /api/projects/join`
     - `GET /api/projects/:id`
     - `POST /api/projects/:id/close`
     - `POST /api/projects/:id/tasks`
     - `PATCH /api/tasks/:id`
     - `DELETE /api/tasks/:id`
   - Serialize writes sequentially so concurrent requests never corrupt JSON files.
   - Add unit/integration tests for server data helpers if needed.
4. **Frontend Integration (`sistema/frontend/`):**
   - Add `/api` proxy to `vite.config.ts`.
   - Create `src/lib/apiClient.ts` and connect `App.tsx`, `LoginPage.tsx`, `DashboardPage.tsx`, `CreateOrJoinProject.tsx`, and `ProjectPage.tsx`.
5. **Tests & Verification:**
   - Update frontend tests (`App.test.tsx`, `LoginPage.test.tsx`, `DashboardPage.test.tsx`, `CreateOrJoinProject.test.tsx`, `ProjectPage.test.tsx`) for the new `apiClient`.
   - Run `npm run test` and `npm run build` in `sistema/frontend/`, and verify live read/write against `sistema/server/index.mjs`.
