# Adult Self v0.8.6 — Stabilization Audit
Date: 2026-11-27
Scope: uploaded source archive + connected Supabase project `adult-self-platform`.
This is an audit snapshot, not a production deployment.

## 1. Frontend checks

- [x] Archive extracted and source structure inspected.
- [x] `src/main.jsx` JSX syntax parsed using the installed TypeScript transpiler: 0 syntax diagnostics.
- [x] Environment variable names and Supabase URL host checked without printing credentials.
- [x] `.gitignore` updated to exclude `.env`, `.env.*`, local files, `node_modules/`, and `dist/`, while retaining `.env.example`.
- [x] `.env.example` changed to placeholders; it no longer carries project-specific connection values.
- [ ] `npm install` — not completed; the package installation command timed out in this environment.
- [ ] Production build — not run because dependencies could not be installed.
- [ ] Browser/Inspect/Network testing — not run; no browser runtime or installed app dependencies were available in this audit environment.
- [ ] Auth/session flows — code-reviewed only; not exercised with a real user session.

### Frontend findings

1. The project is React 19 + Vite 6 and uses `@supabase/supabase-js`.
2. There is no `package-lock.json`; dependency versions use ranges. Reproducible builds require a generated lockfile.
3. The app uses client-side state for page navigation (not a routing library).
4. When Supabase is configured, unauthenticated users are sent to the authentication screen; guest exploration is not currently available.
5. Roadmap and Learning Center query only `published` content; Resource Library queries only `verified` resources.
6. AI Learning Companion is a UI prototype with a local canned response. It is not connected to an AI model/backend.
7. Browser reminders are polled while the app is open; they are not background push notifications.
8. No PWA manifest or service worker is present in the archive.
9. The supplied archive contained `.env`; it is intentionally omitted from this patched archive. The publishable key is designed for client use, but project-specific environment files should not be distributed in source archives.

## 2. Connected Supabase checks (read-only)

- Project `adult-self-platform` is `ACTIVE_HEALTHY`.
- PostgreSQL engine: 17.
- Remote migration history contains 24 migrations.
- The archive contains 7 bootstrap SQL migrations and `database/REMOTE_MIGRATIONS.md` documenting the later remote migration ledger. The exact SQL for those later migrations is not mirrored locally. Do not reapply the remote migrations.
- Edge Functions: none currently deployed.
- Health advisor: no findings returned.
- Public schema tables inspected; all listed public tables have RLS enabled.

### Current curriculum publication state

| Content | Current state |
|---|---:|
| Pillars | 1 draft |
| Modules | 4 draft |
| Lessons | 24 draft |
| Lesson sections | 8 |
| Learning objectives | 3 |
| Assessments | 1 draft |
| Resources | 2 unverified |

The live app queries published/verified content, so these curriculum pages will appear empty to signed-in users until content is reviewed and intentionally published. Do not publish draft content merely to make the UI look populated.

### Security and performance advisors

- 3 internal content/versioning tables have RLS enabled with no policies: `assessment_item_keys`, `content_change_logs`, `lesson_content_versions`. This appears consistent with internal-only storage, but should be explicitly documented and periodically reviewed.
- Advisor reports 14 authenticated-executable `SECURITY DEFINER` functions. Read-only inspection found that the exposed user-facing RPCs generally check `auth.uid()` and set a fixed `search_path`; internal helper functions are restricted to the database owner. These warnings should not be treated as proof of a vulnerability, nor dismissed without regression/security tests.
- Leaked-password protection is disabled in Supabase Auth (warning).
- One foreign key lacks an index: `user_task_subtasks.user_id`.
- 26 indexes are currently unused according to the performance advisor. Do not drop them based only on this snapshot; usage data is still limited.
- No health advisor findings.

## 3. Safe changes made in this audit copy

1. `.gitignore` now excludes `.env` and all `.env.*` files except `.env.example`.
2. `.env.example` now contains placeholders rather than project-specific connection values.
3. The uploaded `.env` file is not included in the patched archive.

No production database schema or user data was modified.

## 4. Blockers before declaring Stabilization complete

1. Install dependencies successfully and generate `package-lock.json`.
2. Run `npm run build` and resolve any build errors.
3. Run the app in a browser and inspect Console + Network.
4. Test sign-up, sign-in, sign-out, email confirmation, password reset, and session persistence using a dedicated test account.
5. Test task, habit, journal, focus-session and reminder CRUD with authenticated RLS-scoped users.
6. Reconcile remote migration SQL into a version-controlled workflow before enabling automated database deployment.
7. Decide which curriculum content is ready for review/publication; preserve draft status until reviewed.

## 5. Supabase change note

The current Supabase changelog notes a Data API exposure change: newly created public tables are no longer automatically exposed, with enforcement across projects from 2026-10-30. Any future tables must be checked for explicit Data API grants and RLS. The current project is on PostgreSQL 17.12.
