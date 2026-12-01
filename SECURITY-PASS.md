# Security pass

The Perfect Batch · Design, Build, Ship · MPCS 51238 · 1 December 2026

Live: recipes-tan-nine.vercel.app · Source: github.com/mrajesh164/recipes

What I checked, what I found, what I fixed. Every claim below was verified
against the code at commit time rather than recalled, and the command that
verified it is named so it can be re-run.

---

## 1. Every table has row level security

**Checked.** Listed every `create table` across `supabase/migrations/`, then every
`alter table … enable row level security`, then every `create policy`, and
compared the three lists.

**Found.** Six tables. All six have RLS enabled. None is missing a policy.

| Table | RLS | Policies | Who can do what |
|---|---|---|---|
| `recipes` | on | `select using (true)` | anyone reads, nobody writes |
| `ingredients` | on | `select using (true)` | anyone reads, nobody writes |
| `texture_scores` | on | `select using (true)` | anyone reads, nobody writes |
| `saved_recipes` | on | select, insert, delete | only your own rows |
| `pantry_items` | on | select, insert, delete | only your own rows |
| `recipe_feedback` | on | select, insert, update, delete | only your own rows |

The three public tables have a `select` policy and **no** insert, update or
delete policy. A missing policy denies, so the app cannot write to the corpus
by construction rather than by convention. Writes happen only through
migrations and the local seed script.

The three personal tables all compare against the JWT subject:

```sql
using ((auth.jwt() ->> 'sub') = user_id)
```

`user_id` is `text`, not `uuid`, because Clerk subjects are strings like
`user_2abc…`. `auth.uid()` returns null for them, so a policy written with it
matches nothing and the app looks empty rather than broken. Eleven policy
expressions use the JWT form; none uses `auth.uid()`.

**Fixed during this pass.** `recipe_feedback` is new as of today. It ships with
four policies rather than three, because a verdict is changeable and therefore
needs `update` with both `using` and `with check`, so a row cannot be updated
into somebody else's name.

## 2. Anything that reads or changes someone's data checks who is signed in

**Checked.** Searched for API route handlers; read `apps/web/src/proxy.ts`; read
`apps/web/src/lib/supabase-user.ts`.

**Found.** There are **no API routes at all** — no `route.ts` anywhere under
`apps/web/src/app`. Data is read in server components and written from the
browser through the Supabase client, so there is no hand-rolled endpoint whose
auth check could be forgotten.

Two independent protections:

- **Route gate.** `proxy.ts` allow-lists the public routes (`/`, `/sign-in`,
  `/sign-up`) and calls `auth.protect()` on everything else. Allow-listing means
  a route added later is protected unless somebody says otherwise, which is the
  safer direction to be wrong in.
- **The caller's own token.** `supabase-user.ts` builds the client with
  `accessToken: async () => session.getToken()`, so every query carries the
  reader's Clerk JWT and RLS applies to it. This is the protection that matters:
  the route gate stops a page from rendering, RLS stops data from being returned.
  Clerk's own deprecation notice on `createRouteMatcher` makes this point —
  middleware path matching can diverge from how Next routes requests. Here it
  diverging would cost a page, not a row.

## 3. Keys out of the repository, and agents out of the env files

**Checked.** `.gitignore`; `git ls-files` for anything env-shaped; a scan of all
tracked files for secret-shaped strings; `.claude/settings.json`; every
`process.env` read in the web app.

**Found.**

- `.gitignore` ignores `.env` and `.env.*`, with `!.env.example` re-included.
  The only env file tracked is `.env.example`, which holds variable names and
  empty values.
- No tracked file contains a live key. The only matches for `sk_live`,
  `service_role` or a JWT shape are inside the secret scanner's own regex, in
  `.githooks/pre-push` and `.github/workflows/ci.yml`.
- The agent deny rule is present and covers writes as well as reads:
  ```json
  { "permissions": { "deny": ["Read(**/.env*)", "Edit(**/.env*)", "Write(**/.env*)"] } }
  ```
- **The web app reads exactly two environment variables**, and both are public
  by design: `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The publishable key is safe to ship
  because RLS is what protects the data, not the key.
- `SUPABASE_SERVICE_ROLE_KEY` appears in exactly one file,
  `packages/corpus/src/seed.ts`, which runs on my machine. It is not in Vercel
  and the deployed app has no code path that could use it. That removes a whole
  category of exposure from production rather than guarding it.

Two scans run automatically, cheapest first: `.githooks/pre-push` refuses a push
whose diff contains a key shape, and `.github/workflows/ci.yml` repeats the scan
plus the typecheck and the 191 tests on every push and pull request.

## 4. Model spending limits

**Checked.** Searched for any model SDK, API key or outbound API call.

**Found.** Not applicable, and deliberately so. The app does use an embedding
model to read words the keyword vocabulary does not know, but it runs **in the
browser** via `@huggingface/transformers`, loaded lazily and only when a word is
genuinely unrecognised. There is no API key, no per-search cost, no spending cap
to set, and no free tier that can start rate-limiting during marking. It also
keeps working on bad kitchen wifi, which is the actual use case.

The cost it does carry is a one-off model download from the Hugging Face CDN on
first use. That is a third-party fetch at runtime, which is worth naming even
though it carries no credential.

---

## Accepted risks, stated rather than hidden

1. **The Supabase MCP server has write access to the database.** `.mcp.json`
   points at `mcp.supabase.com` with the project ref, which lets an agent change
   schema. That is a deliberate trade for a project whose schema rebuilds from
   migrations in seconds, and it is why migrations are the source of truth and
   the dashboard is never edited by hand. It would not be an acceptable trade on
   a database holding other people's data.
2. **Clerk development keys serve production.** `pk_test_*` works on
   `*.vercel.app` and the course does not require a production instance. The
   consequence is strict usage limits, not weaker auth.
3. **The corpus is world-readable.** Intended: it is 1,385 published recipes with
   their sources credited, and the whole point is that a grader can read them
   without an account.
4. **169 recipe photographs are served unoptimised**, because those hosts refuse
   Vercel's image optimiser. This is a performance and cost note rather than a
   security one, recorded here because it is the one place the app bypasses a
   platform default.

## What a fresh pair of eyes should look at

The brief asks for a fresh session to review the project. The findings above come
from direct verification rather than from a second opinion, so the honest gap is
that nobody has yet looked at this adversarially. The highest-value thing such a
review could do is try to read another user's `saved_recipes`, `pantry_items` or
`recipe_feedback` rows by forging a `user_id`, since that is the single control
standing between one reader's data and another's.
