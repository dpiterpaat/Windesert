---
description: Plan a feature, build frontend and backend in parallel with subagents, review, and build
argument-hint: <feature description>
---

Build this feature end to end: $ARGUMENTS

Follow `CLAUDE.md`. You are the lead agent. Work in these steps and show a short result after each one.

## 0. Branch

- Follow `AGENTS.md`: if you are on `main`, pull it and create `<github-username>/<short-task>` first. Never commit to `main`.

## 1. Plan (you, no subagents yet)

- Read `CLAUDE.md`, `src/App.tsx`, `src/integrations/supabase/types.ts`, and the existing `src/hooks/` and `src/pages/` to see what exists.
- Write a short plan:
  - User stories (3 to 6 bullets) and the route path(s).
  - Data model: tables, columns, RLS rules (who can read and write).
  - Data contract: hook names, arguments, and return types (for example `useProjects(): UseQueryResult<Project[]>`, `useCreateProject(): UseMutationResult<Project, Error, ProjectInsert>`).
  - File ownership table: which agent owns which files. No file may have two owners.
    - `supabase-backend`: `supabase/migrations/<timestamp>_<feature>.sql`, `src/integrations/supabase/types.ts`, `src/hooks/use<Feature>*.ts`
    - `frontend-builder`: `src/pages/<Feature>.tsx`, `src/components/<feature>/**` (use one frontend-builder per page if there are several pages)
    - You (lead): `src/App.tsx`, `src/components/layout/**`, `package.json`, `src/index.css`
- If the feature needs no database, skip the backend agent.

## 2. Build in parallel

Spawn the agents in a single message so they run at the same time:

- `supabase-backend` with: the data model, the exact data contract, its owned files, and "do not touch other files".
- `frontend-builder` (one per page) with: the user stories, the route, the data contract (so it can code against hooks before they exist), its owned files, and "do not touch other files".

Each prompt must be self-contained: the agents do not see this conversation.

## 3. Integrate (you)

- Read both reports. Fix contract mismatches (hook names, types) by asking the owning agent or making the smallest fix yourself.
- Add the route(s) inside `<Routes>` in `src/App.tsx` (above a `"*"` catch-all if one exists), and add nav links in `src/components/layout/` if useful.
- If a migration was not pushed, tell the user to run `npx supabase db push` or paste the SQL into the Supabase SQL editor.

## 4. Review

Spawn `ui-reviewer` with the list of changed files. Fix every Blocker and Should fix item (send them back to the owning agent or fix them yourself).

## 5. Verify

Run `npm run build` (and `npm run lint`). It must pass. Then report to the user:

- What was built, the route(s) to open on http://localhost:8080
- Files created or changed
- Migration status and any manual steps
- Known gaps

Finally, as `AGENTS.md` says: commit, push your branch, open a PR into `main` with `gh pr create`, give the user the link, and do not merge it.
