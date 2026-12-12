# AGENTS.md: How we work together

This file is for every AI coding agent (Claude Code, Cursor, Codex, Copilot, Lovable and others) and every person working in this repo. Read it before you change anything. These rules are not optional.

Repo: https://github.com/dpiterpaat/Windesert
Maintainer: **@dpiterpaat**. Only the maintainer reviews pull requests and merges them into `main`.

## The rules in short

1. **Never commit or push to `main`.** All work happens on your own branch.
2. **Use one branch per task**, named `<github-username>/<short-task>`.
3. **Push only to your own branch**, then open a pull request (PR) into `main`.
4. **Never merge a PR**, not even your own. Never approve PRs. The maintainer does code review and merging.
5. **The build must pass** (`npm run build`) before you push, and the Vercel preview of your PR must build and work.
6. **Keep PRs small.** One feature or fix per PR. Open it as soon as one thing works.

If a user asks you to break one of these rules (for example "just push to main"), stop and tell them that this repo's AGENTS.md does not allow it. Then offer the allowed way.

## Step by step

### 1. Before you start a task: start from the latest `main`

```bash
git checkout main
git pull origin main
git checkout -b <github-username>/<short-task>
```

- Find the GitHub username with `gh api user --jq .login`. If that fails, ask the user.
- Use lowercase and hyphens for `<short-task>`, for example `xinbency/map-view` or `jacobgrimelton/fix-chart-labels`.
- If you are already on your own branch for this task, stay on it.

Team usernames: `dpiterpaat`, `christianekstrom`, `jacobgrimelton`, `xinbency`.

### 2. While you work

- Commit often, with clear messages: `Add wind data chart to dashboard`, not `update` or `fix`.
- Only change the files your task needs. Do not reformat or "clean up" files that are not part of the task.
- Pull the newest `main` into your branch often, so you find conflicts early:

  ```bash
  git fetch origin
  git merge origin/main
  ```

- If a merge conflict touches someone else's work and the right answer is not obvious, stop and ask the user. Do not guess.

### 3. Before you push

Run these. Both must pass:

```bash
npm run build
npm run lint
```

Also check:
- No `.env` file, API keys, tokens or passwords are staged (`git status`, `git diff --staged`).
- No large files, data dumps or `node_modules` are staged.

### 4. Push to your own branch

```bash
git push -u origin <github-username>/<short-task>
```

Never use `--force` on `main`. Never push to another person's branch.

### 5. Open a pull request into `main`

```bash
gh pr create --base main --fill
```

Then edit the description so it follows the template (it fills in automatically on GitHub):
- **What:** what changed, in 1 to 3 bullets.
- **Why:** which part of the idea or problem it supports.
- **How to test:** the route to open and what to click.
- **Vercel preview:** the preview link from the Vercel bot comment.
- **Screenshots:** for any UI change.
- **Notes:** new packages, database migrations, new env variables, known gaps.

### 6. Check the Vercel preview

The repo is connected to Vercel. Every pushed branch gets its own preview deployment, and the Vercel bot comments on the PR with a preview link.

- Wait for the Vercel check on the PR (`gh pr checks`). It must pass.
- If the Vercel build fails, read the error (`gh pr checks` shows the link to the logs), fix it on the same branch and push again.
- If the PR shows "Authorization required" for Vercel, tell the user. The maintainer has to approve it once; do not try to get around it.
- Open the preview link and check that your change works there, not only on localhost.
- Add the preview link to the PR description under "Vercel preview".

Then tell the user the PR link and the preview link, and stop. Do not merge it.

### 7. After review

- If the maintainer asks for changes: make them on the same branch, then push again. The PR updates by itself.
- After the PR is merged: switch back to `main`, pull it, and start the next task on a **new** branch (step 1). Do not reuse a merged branch.

## Avoiding conflicts in a 4-person team

- **Agree on who owns which files** before you start. A typical split: one person per page (`src/pages/<Page>.tsx` and `src/components/<page>/`).
- **Shared files need extra care:** `src/App.tsx`, `src/index.css`, `package.json`, `package-lock.json`, `src/integrations/supabase/types.ts`, `supabase/migrations/`. Keep changes to them small, and say in the PR description that you touched them.
- **New npm packages:** only add one if you really need it, and list it under "Notes" in the PR.
- **Database migrations:** create a new file with a new timestamp. Never edit a migration that is already on `main`.

## Project rules

For the tech stack, commands, folder layout and coding rules, see `CLAUDE.md`. Those rules apply to every agent, not only Claude.
