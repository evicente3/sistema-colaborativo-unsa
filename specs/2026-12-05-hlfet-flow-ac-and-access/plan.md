# Plan: HLFET Flows A & C (Fair/Optional) + Project URL Access Guard

Status: Approved

## Affected Files
- `sistema/server/index.mjs`
- `sistema/frontend/src/lib/apiClient.ts`
- `sistema/frontend/src/domain/tasks.ts` & `tasks.test.ts`
- `sistema/frontend/src/components/workspace/TaskDrawer.tsx`
- `sistema/frontend/src/components/workspace/AlertsView.tsx`
- `sistema/frontend/src/pages/ProjectPage.tsx` & `ProjectPage.test.tsx`

## Tasks
- [ ] Add `userId` membership check in `GET /api/projects/:id` (`sistema/server/index.mjs`) and `apiClient.getProject(projectId, userId)` (`apiClient.ts`).
- [ ] Add `computeTaskWeight`, `computeMemberWorkloads` (with `completedLoad` & `totalEffort`), `suggestOptimalAssignee` (Flow A), and fair `suggestRebalanceMove` + `buildProjectAlerts` (Flow C) in `domain/tasks.ts`.
- [ ] Wire Flow A in `TaskDrawer.tsx` and optional/fair Flow C + URL guard in `AlertsView.tsx` and `ProjectPage.tsx`.
- [ ] Add unit tests in `domain/tasks.test.ts`, update `ProjectPage.test.tsx`, and run `npm.cmd run test` + `npm.cmd run build`.
