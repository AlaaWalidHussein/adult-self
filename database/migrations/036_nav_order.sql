-- Adult Self 036: each person can reorder the sidebar items under "مساحتك".
-- Stored on the profile so the order follows them across phone and laptop.
begin;
alter table public.user_profiles add column if not exists nav_order text[];
alter table public.user_profiles add constraint user_profiles_nav_order_len check (nav_order is null or cardinality(nav_order) <= 40);
grant insert (nav_order), update (nav_order) on public.user_profiles to authenticated;
commit;
