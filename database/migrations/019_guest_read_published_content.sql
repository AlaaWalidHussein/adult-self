-- Adult Self 019: visitors (not signed in) can browse published learning content.
-- Read-only, same filters as signed-in users: only published pillars/modules/lessons,
-- verified resources and evidence, published prompts and challenges. No user data.
begin;
grant select on public.pillars, public.modules, public.lessons, public.lesson_sections,
  public.lesson_resources, public.resources, public.lesson_evidence, public.islamic_evidence,
  public.journal_prompts, public.daily_challenges to anon;
alter policy "authenticated users read published pillars" on public.pillars to anon, authenticated;
alter policy "authenticated users read published modules" on public.modules to anon, authenticated;
alter policy "authenticated users read published lessons" on public.lessons to anon, authenticated;
alter policy "authenticated users read sections of published lessons" on public.lesson_sections to anon, authenticated;
alter policy "authenticated users read published lesson resources" on public.lesson_resources to anon, authenticated;
alter policy "authenticated users read verified resources" on public.resources to anon, authenticated;
alter policy "authenticated users read published lesson evidence" on public.lesson_evidence to anon, authenticated;
alter policy "authenticated users read verified evidence" on public.islamic_evidence to anon, authenticated;
alter policy "users read published journal prompts" on public.journal_prompts to anon, authenticated;
alter policy daily_challenges_read_published on public.daily_challenges to anon, authenticated;
commit;
