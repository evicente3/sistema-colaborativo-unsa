# Requirements: HLFET Flows A & C (Fair/Optional) + Project URL Access Guard

Status: Approved

## Story
As a group member, I want optimal assignee suggestion when creating a task (Flow A), a fair and optional workload imbalance alert (Flow C), and project membership enforcement on direct URL access, so that tasks are distributed fairly without penalizing members who already completed their work and non-members cannot open projects by URL.

## Purpose
Complement the coordinator's global HLFET delegation on `main` with continuous, non-destructive assistance during task creation and follow-up, while closing the direct-URL access gap.

## Scope
**In:**
- `GET /api/projects/:id?userId=...` membership validation returning `403` when the user is not a member of the project.
- Flow A in task creation: default `"Automático (Óptimo)"` assignee option using weighted List Scheduling (`w_j = d_j * alpha_j * beta_j`).
- Flow C in project alerts: optional `"Desbalance de carga"` alert that considers both pending and completed (`Hechas`) effort so members who already finished their share are not penalized, with optional `"Reasignar automáticamente"` (coordinator-only) and `"Ignorar sugerencia"` actions.

**Out:**
- Replacing or altering the existing coordinator global HLFET scheduler (`hlfet.ts`).
- Changing the seeded project memberships in `sistema/data/integrantes.json`.

## Behavior
- **R1 (URL Guard):** Opening `/projects/:id` passes the active `userId`; if not listed in `integrantes.json` for that project, the server returns `403` and the UI shows the access-denied/not-found state.
- **R2 (Flow A):** When creating a task, the assignee selector defaults to `"Automático (Óptimo)"`, displaying the recommended member with lowest estimated finish time and active load.
- **R3 (Fair Flow C):** An imbalance alert is only emitted when $\Delta_{\text{active}} = L_{\max} - L_{\min} > 3.0$ (or $> 35\%$ of average) AND transferring a non-critical `Por hacer` task $j^*$ to $i_{\min}$ does not cause $i_{\min}$'s total effort (pending + completed) to exceed $i_{\max}$'s total effort.
- **R4 (Optional Flow C):** The alert displays pending vs. completed points for both members, allows dismissing the suggestion, and exposes `"Reasignar automáticamente"` when the current user is the project coordinator.
