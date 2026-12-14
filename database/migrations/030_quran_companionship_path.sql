-- 030_quran_companionship_path
-- "صحبة القرآن والسنة": a gentle personal wird sized to the user's capacity.
-- Design: https://claude.ai/artifact/VJJjnVosciSm977qAX1QN5
--
-- Rules baked into the schema:
--  * No points, streaks, counters or rankings. Nothing here touches user_points_ledger.
--  * Reflections, muhasaba and weekly reviews are private (owner-only RLS).
--  * Quran text, tafsir and hadith are loaded verbatim from verified datasets by
--    scripts/quran/build_quran_path.py (seed SQL is generated, never hand-typed).
--
-- Seed data (6236 ayat + التفسير الميسر + path items) is applied after this migration with
-- the generated SQL chunks: python3 -I scripts/quran/build_quran_path.py <src> . --sql <dir>

begin;

-- ---------- Reference content (readable by everyone, including guests) ----------
create table if not exists public.quran_surahs (
  number      smallint primary key check (number between 1 and 114),
  name_ar     text not null,
  name_en     text not null,
  ayah_count  smallint not null,
  revelation  text
);

create table if not exists public.quran_ayahs (
  surah            smallint not null references public.quran_surahs(number),
  ayah             smallint not null,
  page             smallint not null check (page between 1 and 604),
  juz              smallint not null check (juz between 1 and 30),
  text_uthmani     text not null,
  tafsir_muyassar  text,
  primary key (surah, ayah)
);
create index if not exists quran_ayahs_page_idx on public.quran_ayahs(page);

create table if not exists public.companionship_items (
  id                 text primary key,
  kind               text not null check (kind in ('tadabbur','dua','sunnah','dhikr')),
  title              jsonb,
  surah              smallint references public.quran_surahs(number),
  ayah_from          smallint,
  ayah_to            smallint,
  hadith_collection  text,
  hadith_number      text,
  hadith_excerpt     text,
  hadith_full        text,
  grading            text,
  reflection         jsonb,
  action             jsonb,
  source_url         text,
  display_order      int not null default 0,
  status             text not null default 'draft' check (status in ('draft','published','withdrawn')),
  text_check         text,
  scholar_review     text,
  created_at         timestamptz not null default now(),
  check ((kind in ('tadabbur','dua') and surah is not null and ayah_from is not null and ayah_to >= ayah_from)
      or (kind in ('sunnah','dhikr') and hadith_collection is not null and hadith_excerpt is not null and grading is not null))
);

alter table public.quran_surahs enable row level security;
alter table public.quran_ayahs enable row level security;
alter table public.companionship_items enable row level security;
drop policy if exists "anyone reads surahs" on public.quran_surahs;
create policy "anyone reads surahs" on public.quran_surahs for select to anon, authenticated using (true);
drop policy if exists "anyone reads ayahs" on public.quran_ayahs;
create policy "anyone reads ayahs" on public.quran_ayahs for select to anon, authenticated using (true);
drop policy if exists "anyone reads published path items" on public.companionship_items;
create policy "anyone reads published path items" on public.companionship_items for select to anon, authenticated using (status = 'published');
revoke all on public.quran_surahs, public.quran_ayahs, public.companionship_items from anon, authenticated;
grant select on public.quran_surahs, public.quran_ayahs, public.companionship_items to anon, authenticated;

-- ---------- Personal, private data ----------
create table if not exists public.companionship_plans (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  size               text not null default 'short' check (size in ('minimal','short','medium','wide')),
  components         text[] not null default array['tadabbur','dhikr'],
  recitation_pages   smallint not null default 1 check (recitation_pages between 0 and 40),
  days               smallint[] not null default array[0,1,2,3,4,5,6]::smallint[],
  reminder_enabled   boolean not null default false,
  reminder_time      time,
  intention          text check (char_length(intention) <= 600),
  next_page          smallint not null default 1 check (next_page between 1 and 604),
  growth_dismissed_at timestamptz,
  size_changed_at    timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (components <@ array['tilawa','tadabbur','hadith','sunnah','dhikr','dua','lesson','seerah','names','muhasaba']),
  check (days <@ array[0,1,2,3,4,5,6]::smallint[])
);

create table if not exists public.companionship_days (
  user_id        uuid not null references auth.users(id) on delete cascade,
  day            date not null,
  mode           text not null default 'normal' check (mode in ('normal','busy','excuse')),
  done           text[] not null default '{}',
  reflection     text check (char_length(reflection) <= 4000),
  action_note    text check (char_length(action_note) <= 1000),
  helped         text check (char_length(helped) <= 2000),
  to_fix         text check (char_length(to_fix) <= 2000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.companionship_weekly_reviews (
  user_id      uuid not null references auth.users(id) on delete cascade,
  week_start   date not null,
  touched      text check (char_length(touched) <= 4000),
  note         text check (char_length(note) <= 2000),
  size_after   text check (size_after in ('minimal','short','medium','wide')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, week_start)
);

create table if not exists public.companionship_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_ref    text not null check (char_length(item_ref) <= 200),
  note        text not null check (char_length(note) between 1 and 2000),
  status      text not null default 'open' check (status in ('open','reviewed','fixed','rejected')),
  created_at  timestamptz not null default now()
);

alter table public.companionship_plans enable row level security;
alter table public.companionship_days enable row level security;
alter table public.companionship_weekly_reviews enable row level security;
alter table public.companionship_reports enable row level security;

drop policy if exists "own plan" on public.companionship_plans;
create policy "own plan" on public.companionship_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own days" on public.companionship_days;
create policy "own days" on public.companionship_days for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own reviews" on public.companionship_weekly_reviews;
create policy "own reviews" on public.companionship_weekly_reviews for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own reports read" on public.companionship_reports;
create policy "own reports read" on public.companionship_reports for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "own reports insert" on public.companionship_reports;
create policy "own reports insert" on public.companionship_reports for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open');

revoke all on public.companionship_plans, public.companionship_days, public.companionship_weekly_reviews, public.companionship_reports from anon, authenticated;
grant select, insert, update, delete on public.companionship_plans, public.companionship_days, public.companionship_weekly_reviews to authenticated;
grant select, insert on public.companionship_reports to authenticated;

-- server-managed timestamps
create or replace function public._companionship_touch() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  if tg_table_name = 'companionship_plans' and tg_op = 'UPDATE' then
    if new.size is distinct from old.size then new.size_changed_at := now(); end if;
  end if;
  if tg_op = 'UPDATE' then new.created_at := old.created_at; end if;
  return new;
end $$;
revoke execute on function public._companionship_touch() from public, anon, authenticated;
drop trigger if exists companionship_plans_touch on public.companionship_plans;
create trigger companionship_plans_touch before insert or update on public.companionship_plans for each row execute function public._companionship_touch();
drop trigger if exists companionship_days_touch on public.companionship_days;
create trigger companionship_days_touch before insert or update on public.companionship_days for each row execute function public._companionship_touch();
drop trigger if exists companionship_reviews_touch on public.companionship_weekly_reviews;
create trigger companionship_reviews_touch before insert or update on public.companionship_weekly_reviews for each row execute function public._companionship_touch();

commit;
