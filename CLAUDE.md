# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server (localhost:3000)
npm run build    # Production build (runs generateStaticParams, surfaces TS errors)
npm run lint     # ESLint
npx tsc --noEmit --incremental false # TypeScript check; the incremental cache can hide errors (demo/, v0_designs/, scripts/ are excluded from tsconfig)
```

There is no test framework. Verification is done by running `npm run build` and checking the route output table.

## Deploys and review (weekly releases, local previews only)

Only `main` deploys to Vercel. Every other branch is blocked by `git.deploymentEnabled` in `vercel.json`, and preview deployments are switched off in the Vercel project settings (`previewDeploymentsDisabled`). Pushing a branch never creates a Vercel preview. Merging to `main` is the decision to go live.

- **Review happens locally.** Run `npm run dev` and send Rich `http://localhost:3000/...` links. For phone checks, run `npm run dev -- -H 0.0.0.0` and give him `http://<this Mac's LAN IP>:3000` (same Wi-Fi). Don't push a branch to get a preview URL.
- **Local runs use the live Supabase database** (`.env.local`). Admin edits made while reviewing locally change real data.
- **Before each release to `main`,** run `npm run build` once locally on `next` to catch build errors. The full static pre-build takes about 12 minutes.
- **Why:** each Vercel deployment stores the full pre-built site (~2GB). Previews pushed the Hobby team over its 10GB Deployment Storage limit (2026-10-21).
- **Escape hatch** (rare, only if Rich asks for a shareable link): temporarily re-enable previews in the project settings, run `vercel deploy`, then `vercel remove <url>` and switch previews back off once reviewed.

## Release policy: code goes live once a week (since 2026-12)

Rich decided on 2026-11-30 to stop pushing each change live as soon as it's finished. Every merge to `main` rebuilds the site from the Supabase database and resets Vercel's page cache, and that's the biggest cost we control against the 5 GB/month egress limit (the Nov 2026 overage paused the database Dec 2–8). Every session follows this policy:

- **Finished work goes to `next`, never straight to `main`.** Do each change on its own branch, review it locally with Rich as usual, and when he approves it, merge it into `next` and push `next`. Pushing `next` never deploys. Update `next` from `main` first (`git checkout next && git merge --ff-only origin/main`, or a normal merge if it has diverged).
- **Release day is Monday morning (Pacific).** The `rich-picks-weekly-release` scheduled task checks the egress budget, builds `next` once locally, lists what's in it in plain language, and asks Rich. Only on his explicit OK for that release: `git checkout main && git merge --no-ff next && git push`, then fast-forward `next` to the new `main`.
- **Skip the week** if `next` has nothing new, if the current cycle (8th to 8th) is already above about 3.5 GB (70% of 5 GB), or if the database is restricted. Skipped changes wait for the next Monday.
- **Data edits are not releases.** Admin saves go live immediately and refresh only the affected pages (`lib/refresh-site.ts`), including awards-night winners. Don't hold them for Monday.
- **Hotfixes are the only exception.** If the live site is broken (errors, broken admin or sign-in, a security problem), the fix may go to `main` the same day with Rich's OK. Then merge `main` into `next`.
- **Docs-only commits don't deploy.** A `main` commit that changes only `*.md` files or `.claude/` is skipped by the `ignoreCommand` in `vercel.json`, so CLAUDE.md updates can go straight to `main`.
- **Never merge to `main` without Rich's OK** for that specific release or hotfix. A scheduled task never merges on its own.

## Database egress budget (Supabase free plan: 5 GB/month)

The live site, local dev, local builds and scripts all read the same Supabase database, and every byte read counts toward the free plan's 5 GB monthly egress. The site went over in Nov 2026 (11.9 GB), and the database was paused Dec 2–8. Supabase gives only one grace period: going over again means immediate restrictions.

- **Builds are the big cost.** Every page in a `generateStaticParams` list is rendered from the database on every build. Keep those lists small (only Rich's films and recent nominees). Don't widen them without checking the cost.
- **Don't run a full `npm run build` for routine changes.** Use `npx tsc --noEmit` plus `npm run dev` checks of the affected pages. Save full builds for structural changes (routing, `generateStaticParams`, config), and batch changes into fewer releases.
- **Film and person pages refresh weekly** (`revalidate = 604800`). Admin saves refresh the affected pages at once via `lib/refresh-site.ts`, so don't shorten this.
- **Bulk data scripts:** select only the columns you need, and avoid re-reading large tables in loops. Bump `site_data_version` once at the end, not per batch.
- **Crawlers drive most page rebuilds.** In Nov 2026, people made ~60k requests and crawlers ~1M. Check `vercel metrics vercel.request.count --group-by bot_name` before assuming traffic is human.

## What This Is

Rich Picks Film Awards — a personal film criticism site tracking awards nominations and Rich's picks across ~20 award organizations (Oscar, BAFTA, DGA, SAG, ASC, etc.) from 1927 to present. Rich Picks' own nominations/winners live in the same DB as all other orgs, distinguished by `o.short_name = 'Rich Picks'`.

## Architecture

### Data Flow

```
PostgreSQL (Supabase) → lib/db.ts (query pool) → lib/awards.ts (queries + transforms) → app/*/page.tsx (Server Components, ISR) → components/ (Client Components for interactivity)
```

**`lib/db.ts`** exports a single `query(sql, params?)` function backed by a `pg.Pool` (max 3 connections per server copy, released after 5 idle seconds via `attachDatabasePool`, with a brief retry when the pooler's 200-connection limit turns one away). Don't raise the max: Vercel runs many copies at once. Always use parameterized queries (`$1`, `$2`). Returns `{ rows: any[], rowCount: number }`.

**`lib/awards.ts`** (~1450 lines) is the central data layer. All DB reads for the public site go through here. It handles:
- Fetching nominations, winners, and categories per year/person/film
- Computing "other awards" badges for each nominee (whether they won/were nominated at Oscar, BAFTA, etc.)
- Canonical category mapping (`canonical_categories` + `category_canonical_map` tables) used to match e.g. "Best Film" (BAFTA) to "Best Picture" (Oscar) — the mapping is loaded lazily and cached in-process
- New people get their surname from `lib/person-name.ts` (`splitForStorage`), including in import scripts: hyphenated family-first names are settled automatically, and unclear ones (Gong Li, Hong Chau) are stored without a surname and listed in `/admin/names` for Rich
- `slugify()`, `personDisplayName()`, `formatNamesList()` utilities used throughout

### Database Schema

Central tables and relationships:

```
organizations → awards → ceremonies → nominations (hub)
                       → categories ↗              ↘→ films
                                                   ↘→ nomination_people → people
```

- **`nominations`**: The join table connecting `ceremony_id`, `category_id`, `film_id`, and `win` (boolean). All Rich Picks picks/wins are rows here with the Rich Picks organization.
- **`reviews`**: `film_id` (UNIQUE), `grade`, `review_text`, `updated_at`. One review per film. Grades are letter grades: `A+`, `A`, `A-`, `B+` … `F`. Compound grades like `A-//B+` are allowed and averaged.
- **`considerations`**: `film_id`, `category_id`, `year`, `detail` (UNIQUE together). Films Rich considered but did not nominate, with optional per-person detail strings.
- **`canonical_categories`** + **`category_canonical_map`**: Canonical cross-org category identities used for badge computation and nominee grouping. Do not modify these manually.
- **`film_crew`**: `film_id`, `person_id`, `crew_role` (Director/Editor/Cinematographer/etc.) — auto-populated from Wikipedia on review creation.

Rich Picks data starts at `RP_START_YEAR = 2005` (defined in `app/year/[year]/page.tsx`).

### Page / Caching Pattern

All dynamic pages use ISR with `revalidate = 3600`. Pages with known params implement `generateStaticParams()` to pre-build at deploy time. The build output table (○ static, ● SSG, ƒ dynamic) is the fastest way to verify caching behavior after changes.

```typescript
export const revalidate = 3600;

export async function generateStaticParams() {
  const years = await getYearsWithDBReviews();
  return years.map(y => ({ year: String(y) }));
}

export default async function Page(props: { params: Promise<{ year: string }> }) {
  const { year } = await props.params; // params are Promises in Next.js 16
  const [data1, data2] = await Promise.all([getX(year), getY(year)]);
  return <ClientComponent data1={data1} data2={data2} />;
}
```

### Admin

`proxy.ts` (not `middleware.ts`) handles auth — Next.js 16 uses `proxy.ts` as its middleware entry point. It intercepts all `/admin/*` (except `/admin/login`), checks Supabase session, and redirects unauthenticated users. Do not create a `middleware.ts`; it will conflict.

Admin writes go through API routes in `app/api/admin/`. The `add-review` route is the most complex: it finds-or-creates a film, upserts a review, inserts considerations, and auto-fetches crew from Wikipedia.

### Styling

CSS custom properties in `app/globals.css`, not a Tailwind config file. Key variables: `--background`, `--foreground`, `--card`, `--primary` (Oscar gold `#d4af37`), `--accent`, `--border`, `--muted`, `--grade-a/b/c/d/f`. The site is always in dark mode; light/dark CSS blocks exist but are identical. Use `bg-card`, `bg-background`, `text-foreground`, `text-muted-foreground`, `border-border` etc. from these variables — avoid hardcoded hex values in components.

Hexagon shape utility: `clip-hexagon` class (defined in globals.css as a clip-path). Used throughout for badge/avatar styling.

### Component Conventions

- Pages are async Server Components; interactive pieces are extracted into `"use client"` components passed data as props.
- Import links from `@/components/site-link`, never `next/link`. It preloads a page only on hover, touch, or focus; Next's default preloads every visible link, which floods the database from link-heavy pages.
- UI primitives live in `components/ui/` (Radix + shadcn wrappers). Use these rather than raw Radix.
- `award-icons.tsx` is a client component rendering award badges with Radix Popover tooltips — it handles the full badge-to-popover rendering pipeline.
- `lib/films-data.ts` loads `data/films.json` (a local flat list of Rich Picks-reviewed films used for fast client-side filtering on the homepage). This is separate from DB data.

## Non-Production Directories

`demo/`, `v0_designs/`, and `scripts/` are excluded from TypeScript compilation (see `tsconfig.json`). They are old prototypes and data-migration scripts — never served by the Next.js app. Do not modify them to fix TS errors.
