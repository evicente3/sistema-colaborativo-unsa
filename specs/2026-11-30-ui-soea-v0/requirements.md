# Requirements: SOEA Visual Design & Interactive Workspace UI
Status: Approved

## Story
As a group member, I want the frontend to adopt the SOEA visual design system (`#F8F8F6` / `#0F766E` / Plus Jakarta Sans + Inter) and include the interactive Kanban workspace, task drawer, alerts view, invite drawer, project closure summary, and read-only timeline from the approved v0 prototype (`prototipo v1`), so that the real app matches the validated design while preserving existing Supabase auth and tests.

## Scope
**In:**
- Update design tokens in `sistema/frontend/tailwind.config.js` and `sistema/frontend/src/index.css` (and `index.html` Google Fonts: Plus Jakarta Sans & Inter) to match the SOEA palette (`#F8F8F6` surface, `#F1F1EE` column surface, `#FFFFFF` cards, `#E5E5E0` borders, `#0F766E` primary teal, semantic colors for overdue/due-soon/blocked/critical-path/done).
- Update `AppLayout`, `LoginPage`, `DashboardPage`, and `CreateOrJoinProject` to match the SOEA visual layout (clean topbar with `SOEA` mark, profile dropdown with sign-out, notifications popover, project cards with search/filter, and modals for creating/joining projects) while keeping existing Supabase auth/project integration intact.
- Update `ProjectPage` to render the SOEA project workspace (`Tablero` Kanban with 4 columns, `Cronograma` read-only view, `Alertas` view, `Editar tarea` / `Nueva tarea` drawer, `Invitar al equipo` drawer, and `Cerrar proyecto y resumen de aportes` drawer), using pure domain helpers in `src/domain/` for automatic blocking, cycle detection, and alerts.
- Preserve existing unit/component tests and add Vitest tests for the new domain helpers and updated UI components.

**Out:**
- Replacing Supabase auth/project persistence with local JSON server (handled in a separate spec if needed).
- Mobile-specific responsive layouts beyond standard desktop usability.
- Free-form chat, file attachments, or external notifications.

## Behavior
- **R1. SOEA Design System:** All pages use the `#F8F8F6` / `#0F766E` palette, `1px` `#E5E5E0` borders, and `Plus Jakarta Sans` + `Inter` typography.
- **R2. Login & Dashboard:** `LoginPage` presents the two-column SOEA layout with Google sign-in only. `DashboardPage` shows project cards, search/filter, notifications popover, and modals to create or join a project.
- **R3. Project Workspace:** `ProjectPage` supports switching between `Tablero`, `Cronograma` (read-only), and `Alertas`, plus drawers for editing/creating tasks, inviting members (code & link), and closing the project.
- **R4. Domain Rules (`src/domain/`):** Pure TypeScript functions enforce no dependency cycles, automatic `Bloqueadas` status when predecessors are unfinished, and dynamic alert generation.
