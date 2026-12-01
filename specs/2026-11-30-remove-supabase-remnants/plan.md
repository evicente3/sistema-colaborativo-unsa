# Plan: Removing Supabase Remnants

## Steps
1. **Remove Supabase-only runtime artifacts:** Delete the unused frontend client and test, both Supabase environment templates, and all SQL migrations in the obsolete Supabase directory.
2. **Remove dependency:** Remove `@supabase/supabase-js` from the frontend manifest and regenerate the lockfile using npm.
3. **Ignore installed dependencies:** Add `node_modules/` to `.gitignore` and remove tracked dependency files from the Git index without deleting the local installation.
4. **Update current docs/specs:** Replace stale Supabase architecture, OAuth, SQL migration, and RLS instructions with the local Node/JSON demo model in README, VISION, tech-stack, roadmap, and affected active feature specifications. Remove the obsolete Google-auth feature spec.
5. **Align local login copy:** Change the misleading Google sign-in wording and update the focused login test.
6. **Clean agent guidance:** Remove obsolete SDD workflow requirements and the comprehension-question instruction from `AGENTS.md`.
7. **Validate:** Run frontend tests and build, verify the dependency is absent, and search active code and operational documentation/specifications for remaining Supabase references. Preserve ignored `.env.local`, generated caches/build output, and historical academic deliverables.
