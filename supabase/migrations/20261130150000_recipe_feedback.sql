-- What a reader thought after actually baking it.
--
-- The first table here that records a judgement rather than a fact. recipes,
-- ingredients and texture_scores are measurements; saved_recipes and
-- pantry_items are a reader's own bookkeeping. This is an opinion, and it is
-- the first one, so it is worth saying what it is for: closing the loop. The
-- app spends a whole panel arguing why a recipe should suit you, and until now
-- there was nowhere to say whether it did.
--
-- One row per reader per recipe, with unique (user_id, recipe_id), so the
-- verdict is a fact about a pair rather than a log of changes of mind.
-- Changing your mind is an update; it does not accumulate rows.
--
-- `liked` is a plain boolean rather than a rating. The request was "liked, or
-- did not like", and a five-point scale would invite a precision nobody has
-- about their own baking: the difference between a 3 and a 4 on a cookie is
-- not reportable, while "would I make this again" is. No opinion is the
-- absence of a row, which keeps "has not said" and "said no" from collapsing
-- into one value.

create table if not exists public.recipe_feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null,
  recipe_id  uuid not null references public.recipes (id) on delete cascade,
  liked      boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, recipe_id)
);

create index if not exists recipe_feedback_user_id_idx on public.recipe_feedback (user_id);

alter table public.recipe_feedback enable row level security;

-- user_id is text and compared against the JWT subject, not auth.uid().
-- Clerk subjects are strings like user_2abc..., so auth.uid() returns null
-- here and every policy written with it matches nothing: the failure that
-- looks like an empty app rather than a broken one.
--
-- Four policies rather than the three the other tables have. The others are
-- add-and-remove; a verdict is also changeable, so update is here too, with
-- both using and with check, so a row cannot be updated into someone else's
-- name.

drop policy if exists "read own feedback" on public.recipe_feedback;
create policy "read own feedback"
  on public.recipe_feedback for select
  using ((auth.jwt() ->> 'sub') = user_id);

drop policy if exists "record own feedback" on public.recipe_feedback;
create policy "record own feedback"
  on public.recipe_feedback for insert
  with check ((auth.jwt() ->> 'sub') = user_id);

drop policy if exists "change own feedback" on public.recipe_feedback;
create policy "change own feedback"
  on public.recipe_feedback for update
  using ((auth.jwt() ->> 'sub') = user_id)
  with check ((auth.jwt() ->> 'sub') = user_id);

drop policy if exists "withdraw own feedback" on public.recipe_feedback;
create policy "withdraw own feedback"
  on public.recipe_feedback for delete
  using ((auth.jwt() ->> 'sub') = user_id);

comment on table public.recipe_feedback is
  'One verdict per reader per recipe, after baking it. Read with the reader, '
  'never aggregated across readers: nothing in the ranking uses this, and a '
  'public average would need its own decision about whether one person can '
  'move the recommendation everyone else sees.';
