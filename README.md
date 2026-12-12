# Norrsken Fixathon

Hackathon app built with Vite, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, React Router v7, TanStack Query, and Supabase. The repo is set up for building fast with Claude Code agents (see `CLAUDE.md` and `.claude/`).

## Setup

Requirements: Node.js 20+ and a Supabase project (free tier is fine).

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your env file:

   ```bash
   cp .env.example .env
   ```

   Fill in the values from Supabase Dashboard > Project Settings > API:

   ```bash
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<publishable or anon key>
   ```

   Never commit `.env`. Never put the service role key in the frontend.

3. Run the database migrations (files in `supabase/migrations/`). Pick one option:

   - With the Supabase CLI:

     ```bash
     npx supabase login
     npx supabase link --project-ref <project-ref>
     npx supabase db push
     ```

     Optional, regenerate types after a schema change:

     ```bash
     npx supabase gen types typescript --linked > src/integrations/supabase/types.ts
     ```

   - Without the CLI: open Supabase Dashboard > SQL Editor, paste each migration file in order (oldest first), and run it.

4. Start the dev server:

   ```bash
   npm run dev
   ```

   Open http://localhost:8080.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 8080 |
| `npm run build` | Type check and production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |

## Project structure

```
src/
  pages/                  one file per route
  components/ui/          shadcn components (npx shadcn@latest add <name>)
  components/layout/      app shell and navigation
  hooks/                  TanStack Query hooks for Supabase data
  integrations/supabase/  client.ts and generated types.ts
  lib/                    helpers (cn)
supabase/migrations/      SQL migrations with RLS
```

## Deploy

This is a single page app, so all paths must serve `index.html`. Both configs are already in the repo.

### Vercel

1. Import the repo in Vercel. Framework preset: Vite. Build command `npm run build`, output directory `dist`.
2. Add the env vars `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Deploy. `vercel.json` rewrites every path to `/index.html`.

### Netlify

1. Import the repo in Netlify. Build command `npm run build`, publish directory `dist`.
2. Add the same two env vars.
3. Deploy. `public/_redirects` (`/* /index.html 200`) is copied into `dist/` and handles SPA routing.

After deploying, add your site URL in Supabase Dashboard > Authentication > URL Configuration if you use auth.

## Building features with Claude Code

Open the repo in Claude Code and run:

```
/feature <what you want to build>
```

Example: `/feature a page where volunteers can list repair events and sign up for them`

The command will:

1. Plan the feature: user stories, data model, hook contract, and which agent owns which files.
2. Spawn `supabase-backend` (migration with RLS, types, hooks in `src/hooks`) and `frontend-builder` (page and components with shadcn) in parallel.
3. Add the route to `src/App.tsx` above the `"*"` catch-all.
4. Run `ui-reviewer` (build, responsiveness, accessibility, theme tokens) and fix what it finds.
5. Run `npm run build` and report what changed.

You can also call the agents directly, for example: "use the supabase-backend agent to add a comments table". Agent definitions live in `.claude/agents/`, and project rules live in `CLAUDE.md`.
