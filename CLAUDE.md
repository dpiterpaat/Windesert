# CLAUDE.md

Hackathon app built on a Lovable-style stack. Optimize for speed, but keep the build green.

**Team git workflow (required):** read and follow @AGENTS.md. Never push to `main`; work on your own branch `<github-username>/<short-task>`, push it, and open a pull request. Only @dpiterpaat reviews and merges.

**Prediction method:** before you touch model output, the data contract (`src/data/types.ts`) or pages that show risk, remaining life or maintenance, read `docs/PREDICTION_METHOD.md`. It is the team's chosen basis for predictions: the SCADA reliability workflow of Dao et al. (2025), combined with condition diagnostics.

## Stack

- Vite 8, React 19, TypeScript
- Tailwind CSS v4 (theme tokens in `src/index.css`), shadcn/ui (`src/components/ui`)
- React Router v7 (`react-router-dom`), TanStack Query v5
- Supabase (`@supabase/supabase-js`), zod, react-hook-form (`@hookform/resolvers/zod`)
- sonner (toasts), lucide-react (icons)
- Path alias: `@/` -> `src/`

## Commands

```bash
npm run dev      # dev server on http://localhost:8080
npm run build    # tsc -b && vite build (must pass before you report done)
npm run lint     # oxlint
npx shadcn@latest add <name>        # add a shadcn component to src/components/ui
npx supabase db push                # apply supabase/migrations to the linked project
npx supabase gen types typescript --linked > src/integrations/supabase/types.ts
```

## Folder conventions

- `src/pages/` - one file per route (`FeatureName.tsx`), default export
- `src/components/ui/` - shadcn components only (generated; edit sparingly)
- `src/components/layout/` - app shell, nav, header, footer
- `src/components/<feature>/` - components used by one feature
- `src/hooks/` - TanStack Query hooks (`useThings.ts`) and other hooks
- `src/integrations/supabase/` - `client.ts` (the only Supabase client) and `types.ts` (generated)
- `src/lib/` - helpers (`cn` in `utils.ts`)
- `supabase/migrations/` - SQL migrations, named `YYYYMMDDHHMMSS_description.sql`

## Rules

- UI: use shadcn components first. Add missing ones with `npx shadcn@latest add`.
- Styling: use theme tokens (`bg-background`, `text-foreground`, `bg-primary`, `text-muted-foreground`, `border-border`, etc.). No hardcoded colors (no `#hex`, `rgb()`, `bg-blue-500`). Merge classes with `cn()`.
- Icons: lucide-react only.
- Data: always TanStack Query (`useQuery` / `useMutation`) wrapping the shared client from `@/integrations/supabase/client`. Never create a second client. Invalidate queries after mutations.
- Forms: react-hook-form + zod schema (`zodResolver`) with shadcn `Input`, `Label`, `Textarea`, `Select`. There is no shadcn `Form` component in this repo.
- Feedback: toasts via `toast` from `sonner` (success and error on every mutation).
- Routing: add new routes inside `<Routes>` in `src/App.tsx`. If a `"*"` catch-all route exists, put new routes above it.
- Auth: there is no login in the app right now. Do not add auth unless the task asks for it.
- Responsive: mobile first; check at 375px and 1280px.
- Accessibility: labels on inputs, `alt` on images, buttons are `<Button>`, not clickable divs.
- Database: every table gets `enable row level security` plus explicit policies in the same migration. Never edit a migration that is already pushed; add a new one.
- Secrets: never commit `.env`. Only the Supabase URL and publishable (anon) key go in the frontend. Never use the service role key in `src/`.

## Parallel agent work

When several agents work at once:

- Split work by folder and file ownership. Before starting, each agent is told which files it owns. Do not edit files you do not own; ask the lead agent instead.
- One agent per feature page: it owns `src/pages/<Feature>.tsx` and `src/components/<feature>/`.
- The backend agent (`supabase-backend`) owns `supabase/migrations/`, `src/integrations/supabase/types.ts`, and `src/hooks/use<Feature>*.ts`.
- Shared files (`src/App.tsx`, `src/components/layout/`, `src/index.css`, `package.json`) are owned by the lead agent. Feature agents report the route or dependency they need instead of editing these.
- Agree on the data contract (table names, columns, hook names and return types) before agents start, so frontend and backend can build in parallel.
- Always run `npm run build` before reporting done, and report any errors you could not fix.
- Agents in `.claude/agents/`: `frontend-builder`, `supabase-backend`, `ui-reviewer`. Use `/feature <description>` to run the full flow.

## shadcn here is built on Base UI, not Radix

The components in src/components/ui use `@base-ui/react` (style "base-nova"). Most shadcn examples online use Radix, so adapt them:
- There is no `asChild`. Pass the element in `render` instead: `<DropdownMenuTrigger render={<Button variant="ghost" />}>`.
- For a link that looks like a button, use `<Link className={buttonVariants({ variant: "outline" })}>`.
- `DropdownMenuLabel` must sit inside a `DropdownMenuGroup`.
- `cn` comes from `@/lib/utils`.
