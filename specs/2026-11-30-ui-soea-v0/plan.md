# Plan: SOEA Visual Design & Interactive Workspace UI

## Architecture & Files
1. **Design Tokens & Fonts:**
   - Update `sistema/frontend/index.html` to load `Plus Jakarta Sans` and `Inter` and set title `SOEA`.
   - Update `sistema/frontend/tailwind.config.js` and `sistema/frontend/src/index.css` with SOEA color tokens and utility classes adapted from `prototipo v1` (`soea-pages.css` / `soea-fixes.css` cleaned for Vite + Tailwind).
2. **Pure Domain Module (`sistema/frontend/src/domain/tasks.ts`):**
   - Extract and type-check pure functions for task normalization (automatic `Bloqueadas`), cycle detection (`hasCycle`), and alert calculation (`buildProjectAlerts`).
   - Add unit tests in `sistema/frontend/src/domain/tasks.test.ts`.
3. **App Shell, Login & Dashboard:**
   - Update `sistema/frontend/src/components/AppLayout.tsx` (SOEA topbar, notifications popover, user menu with sign-out).
   - Update `sistema/frontend/src/pages/LoginPage.tsx` (SOEA two-column layout, local demo account selector).
   - Update `sistema/frontend/src/pages/DashboardPage.tsx` and `src/components/CreateOrJoinProject.tsx` (project cards, search/filter, create/join modals).
4. **Project Workspace:**
   - Build modular workspace components under `sistema/frontend/src/components/workspace/` (Kanban board, read-only Cronograma, Alertas view, Task drawer, Invite drawer, Close project drawer) integrated into `sistema/frontend/src/pages/ProjectPage.tsx`.
5. **Tests & Verification:**
   - Update/verify existing tests (`LoginPage.test.tsx`, `DashboardPage.test.tsx`, `ProjectPage.test.tsx`, `AppLayout.test.tsx`, `CreateOrJoinProject.test.tsx`, `App.test.tsx`).
   - Run `npm run test` and `npm run build` from `sistema/frontend/`.
