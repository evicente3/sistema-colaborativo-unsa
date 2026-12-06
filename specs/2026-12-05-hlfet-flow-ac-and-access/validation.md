# Validation: HLFET Flows A & C (Fair/Optional) + Project URL Access Guard

Status: Approved

## Automated Checks
- `npm.cmd run test` in `sistema/frontend` (Vitest)
- `npm.cmd run build` in `sistema/frontend` (`tsc && vite build`)

## Manual Verification
1. Log in as Lucía or Mateo and open `/projects/garden` directly in the browser → should show access denied / not found (`403`).
2. Log in as Ana (coordinator) in `volunteer`, click **Nueva tarea** → `"Automático (Óptimo)"` is selected and previews the optimal assignee.
3. In **Alertas**, verify `Desbalance de carga` shows pending vs. completed effort, can be dismissed with `"Ignorar sugerencia"`, and allows coordinator reassignment without touching critical-path or `En curso` tasks.
