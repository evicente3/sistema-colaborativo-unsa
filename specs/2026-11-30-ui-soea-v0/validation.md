# Validation: SOEA Visual Design & Interactive Workspace UI

## Automated Checks
- `npm run test` (Vitest) in `sistema/frontend/` passes all existing and new unit/component tests (including `src/domain/tasks.test.ts`).
- `npm run build` (`tsc && vite build`) in `sistema/frontend/` completes with zero TypeScript or bundler errors.
- `npm run lint` in `sistema/frontend/` passes with zero warnings/errors.

## Functional Verification
- **Login:** The local demo account selector is shown; selecting an account opens the local workspace.
- **Dashboard:** Users can search/filter projects, open `+ Nuevo proyecto` and `Unirme con código` modals, and see the notifications popover.
- **Project Workspace:**
  - `Tablero` displays 4 columns (`Por hacer`, `En curso`, `Bloqueadas`, `Hechas`).
  - Tasks with unfinished predecessors automatically appear in `Bloqueadas` and unblock when predecessors move to `Hechas`.
  - Creating/editing tasks rejects circular dependencies.
  - `Cronograma` renders a read-only timeline without horizontal overflow.
  - `Alertas`, `Invitar al equipo` (code + link copy), and `Cerrar proyecto` drawers open and render cleanly.
