# Security pass

The Perfect Batch · Design, Build, Ship · MPCS 51238 · 1 December 2026

Live: recipes-tan-nine.vercel.app · Source: github.com/mrajesh164/recipes

What I checked and what I found. Each section names the command I used, so it
can be re-run.

---

## 1. Row level security on every table

**How I checked.** Listed every `create table` across `supabase/migrations/`,
then every `alter table … enable row level security`, then every
`create policy`, and compared the three lists.

**Result.** Six tables. All six have RLS on. None is missing a policy.

| Table | RLS | Policies | Who can do what |
|---|---|---|---|
| `recipes` | on | `select using (true)` | anyone reads, nobody writes |
| `ingredients` | on | `select using (true)` | anyone reads, nobody writes |
| `texture_scores` | on | `select using (true)` | anyone reads, nobody writes |
| `saved_recipes` | on | select, insert, delete | only your own rows |
| `pantry_items` | on | select, insert, delete | only your own rows |
| `recipe_feedback` | on | select, insert, update, delete | only your own rows |

The three public tables have a `select` policy and no insert, update or delete
policy. A missing policy denies, so the app cannot write to the corpus. Writes
happen through migrations and the local seed script.

The three personal tables compare against the JWT subject:

```sql
using ((auth.jwt() ->> 'sub') = user_id)
```

`user_id` is `text`, not `uuid`, because Clerk subjects are strings like
`user_2abc…`. `auth.uid()` returns null for them, so a policy written with it
matches nothing and the app looks empty rather than broken. Eleven policy
expressions use the JWT form; none uses `auth.uid()`.

`recipe_feedback` is new as of today. It has four policies rather than three,
because a verdict can be changed, so `update` needs both `using` and
`with check` to stop a row being updated into another user's name.

## 2. Auth checks on anything touching someone's data

**How I checked.** Searched for API route handlers; read
`apps/web/src/proxy.ts` and `apps/web/src/lib/supabase-user.ts`.

**Result.** There are no API routes — no `route.ts` anywhere under
`apps/web/src/app`. Data is read in server components and written from the
browser through the Supabase client, so there is no endpoint of my own whose
auth check could be missing.

Two protections:

- **Route gate.** `proxy.ts` allow-lists the public routes (`/`, `/sign-in`,
  `/sign-up`) and calls `auth.protect()` on everything else. A route added later
  is protected unless it is added to the list.
- **The caller's token.** `supabase-user.ts` builds the client with
  `accessToken: async () => session.getToken()`, so every query carries the
  reader's Clerk JWT and RLS applies to it.

If the two disagree, RLS is the one that decides. Clerk's deprecation notice on
`createRouteMatcher` makes the same point: middleware path matching can diverge
from how Next routes requests, so it should not be the only check.

## 3. Keys and env files

**How I checked.** `.gitignore`; `git ls-files` for anything env-shaped; a scan
of all tracked files for secret-shaped strings; `.claude/settings.json`; every
`process.env` read in the web app.

**Result.**

- `.gitignore` ignores `.env` and `.env.*`, with `!.env.example` re-included.
  The only env file tracked is `.env.example`, which holds variable names and
  empty values.
- No tracked file contains a live key. The only matches for `sk_live`,
  `service_role` or a JWT shape are inside the secret scanner's own regex, in
  `.githooks/pre-push` and `.github/workflows/ci.yml`.
- The agent deny rule covers writes as well as reads:
  ```json
  { "permissions": { "deny": ["Read(**/.env*)", "Edit(**/.env*)", "Write(**/.env*)"] } }
  ```
- The web app reads two environment variables, both public by design:
  `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The
  publishable key is safe to ship because RLS is what protects the data.
- `SUPABASE_SERVICE_ROLE_KEY` appears in one file,
  `packages/corpus/src/seed.ts`, which runs locally. It is not in Vercel, and
  the deployed app has no code path that reads it.

Two scans run automatically: `.githooks/pre-push` refuses a push whose diff
contains a key shape, and `.github/workflows/ci.yml` repeats the scan plus the
typecheck and the 191 tests on every push and pull request.

## 4. Model spending limits

**How I checked.** Searched for any model SDK, API key or outbound API call.

**Result.** Not applicable. The app uses an embedding model to read words the
keyword vocabulary does not know, but it runs in the browser via
`@huggingface/transformers`, loaded only when a word is unrecognised. There is
no API key and no per-search cost, so there is no spending cap to set.

The one cost is a 22 MB model download from the Hugging Face CDN on first use.
That is a third-party fetch at runtime, listed here because it happens even
though no credential is involved.

---

## Accepted risks

1. **The Supabase MCP server has write access to the database.** `.mcp.json`
   points at `mcp.supabase.com` with the project ref, which lets an agent change
   schema. The schema rebuilds from migrations in seconds, which is why
   migrations are the source of truth and the dashboard is not edited by hand.
   I would not make this trade on a database holding other people's data.
2. **Clerk development keys serve production.** `pk_test_*` works on
   `*.vercel.app` and the course does not require a production instance. The
   consequence is strict usage limits, not weaker auth.
3. **The corpus is world-readable.** Intended: 1,385 published recipes with
   their sources credited, readable without an account.
4. **169 recipe photographs are served unoptimised**, because those hosts refuse
   Vercel's image optimiser. A performance and cost note rather than a security
   one, listed because it is the one place the app bypasses a platform default.

## Not yet reviewed by anyone else

The brief asks for a fresh session to review the project. Everything above is my
own verification, so no one has looked at it adversarially yet. The most useful
thing such a review could try is reading another user's `saved_recipes`,
`pantry_items` or `recipe_feedback` rows by forging a `user_id`, since RLS is the
only control between one reader's data and another's.
