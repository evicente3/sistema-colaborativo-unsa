# Tech Stack

## Stack
- **Frontend:** React + TypeScript (responsive web for mobile and desktop, under `sistema/frontend/`).
- **Styling:** Tailwind CSS (fast responsive UI without custom CSS overhead).
- **Backend & Persistence:** Lightweight local Node.js HTTP server (`sistema/server/index.mjs`) persisting normalized tables as plain-text JSON files (`sistema/data/usuarios.json`, `proyectos.json`, `integrantes.json`, `tareas.json`, `dependencias.json`).
- **Domain logic:** Pure TypeScript module (`sistema/frontend/src/domain/`), independent of React and persistence, unit-tested with Vitest.

## Architecture rules (never violate)
- **Domain isolation:** Precedence/cycle detection, automatic task blocking, critical path, and alert calculations live in pure TypeScript functions with zero imports from React, DOM, or server/data-access code.
- **Local-demo boundary:** The Node server and local account selector are for a single-machine demonstration, not production authentication or authorization and not safe to expose to an untrusted network.
- **No external cron or background jobs:** Alerts are computed on login/load from current task state.
- **No unapproved dependencies:** Add new npm packages only after explicit user approval.

## Data rules
- **Source of truth:** Seeded and persisted demo records are the JSON files in `sistema/data/`; writes are made by `sistema/server/index.mjs`.
- **Data format:** Keep JSON human-readable with two-space indentation and preserve the existing table/record shapes.
- **Permissions:** The local prototype does not enforce per-user access control; do not treat demo account selection as authentication.
- **Reference docs:** `docs/VISION.md` and `README.md` provide product and run context.

## Conventions
- **Language:** Specs, code, identifiers, and commit messages in English; all user-facing UI copy in Spanish.
- **Styling:** Every UI story ships with responsive Tailwind CSS styling (mobile and desktop); never leave user-facing pages as unstyled HTML.
- **Folder layout:** App code under `sistema/frontend/`; domain module under `sistema/frontend/src/domain/`; tests alongside domain/feature modules.
- **Error handling:** Validate inputs and handle HTTP/network errors at UI/service boundaries; keep domain functions throwing typed errors or returning explicit result objects.

## Verification commands
| Command | Run from | Status |
|---|---|---|
| `npm run test` (Vitest) | `sistema/frontend` | configured |
| `npm run build` (`tsc && vite build`) | `sistema/frontend` | configured |
| `npm run lint` | `sistema/frontend` | to configure |

## Git
- Never work on `main`. Use `feat/<story>` for features and `docs/<name>` for documentation.
- Atomic commits with Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`).
- Merge via pull request (or local merge) only after the verification commands pass.
