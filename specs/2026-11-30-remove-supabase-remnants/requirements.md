# Requirements: Removing Supabase Remnants
Status: Approved

## Story
As a maintainer of the local Node/JSON demo, I want obsolete Supabase code, configuration, migrations, and current documentation removed or updated, so the repository reflects the active local architecture.

## Scope
**In:**
- Remove the unused Supabase client and its tests, environment examples, SQL migrations, and frontend dependency.
- Ignore `node_modules/` and remove previously tracked dependency files from Git while keeping the local installation intact.
- Update the lockfile and current documentation/specifications to describe the local Node server and JSON persistence.
- Remove stale Google OAuth wording from the local login UI where it misrepresents the local account flow.
- Update `AGENTS.md` to remove SDD skill workflow requirements and the comprehension-question requirement.
- Preserve the local ignored `.env.local` and unrelated user changes.
- Preserve historical academic deliverables (including the IEEE article source/PDF/ZIP and presentation) as records of the earlier project architecture, even if they mention Supabase.

**Out:**
- Replacing or changing the Node/JSON backend behavior.
- Editing generated dependency caches, build output, or historical academic deliverables.

## Requirements
- **R1.** The active frontend must not import or depend on Supabase.
- **R2.** Supabase-only client, tests, configuration templates, and migration files are removed.
- **R3.** Current project documentation and specifications describe local Node/JSON behavior without Supabase-specific setup or RLS guidance.
- **R4.** The local login copy accurately describes selecting a local demo account.
- **R5.** `AGENTS.md` contains no SDD skill workflow references and no instruction to end with a comprehension question.
- **R6.** Existing local server, JSON persistence, frontend behavior, and unrelated worktree changes are preserved; untracking `node_modules/` does not delete its local files.
- **R7.** Historical academic deliverables remain unchanged; the no-Supabase cleanup applies to active code and operational documentation/specifications.
