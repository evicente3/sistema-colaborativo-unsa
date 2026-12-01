# Validation: Removing Supabase Remnants

## Automated Checks
- `npm test` in `sistema/frontend/` passes.
- `npm run build` in `sistema/frontend/` succeeds.

## Cleanup Checks
- `@supabase/supabase-js` is absent from the frontend manifest and lockfile.
- No active frontend source or operational documentation/specifications mention or configure Supabase. Exclude this cleanup spec itself and preserved historical academic deliverables from the search.
- Supabase-only client, environment templates, and SQL migrations are removed.
- `node_modules/` is ignored and no dependency files are tracked, while the local installation remains on disk.
- Current docs/specifications describe the Node/JSON demo and no longer instruct users to configure Supabase.
- `AGENTS.md` has no SDD skill or comprehension-question requirement.
- Local server and unrelated pre-existing worktree changes remain untouched.
- Historical academic deliverables remain unchanged as records of the earlier architecture.
- Generated dependency caches and local ignored configuration remain untouched.
