# Plan: Removing Supabase Remnants

## Steps
1. **Remove Supabase-only runtime artifacts:** Delete the unused frontend client and test, both Supabase environment templates, and the obsolete SQL migration directory.
2. **Remove dependency:** Remove `@supabase/supabase-js` from the frontend manifest and regenerate the lockfile using npm.
3. **Update current docs/specs:** Replace stale Supabase architecture, OAuth, SQL migration, and RLS instructions with the local Node/JSON demo model in README, VISION, tech-stack, roadmap, and affected active feature specifications. Remove the obsolete Google-auth feature spec.
4. **Align local login copy:** Change the misleading Google sign-in wording and update the focused login test.
5. **Clean agent guidance:** Remove obsolete SDD workflow requirements and the comprehension-question instruction from `AGENTS.md`.
6. **Validate:** Run frontend tests and build, verify the dependency is absent, and search active code and operational documentation/specifications for remaining Supabase references. Preserve ignored `.env.local`, generated caches/build output, and historical academic deliverables.
