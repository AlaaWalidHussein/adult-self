-- 016_publish_curriculum: publish the content-map curriculum (owner's OK, 2026-12-14).
-- Publishes every pillar, module and lesson. Videos/links are already 'verified';
-- the 42 Nawawi hadith are 'verified' by 015 with their Dorar gradings and disagreements.
-- Reversible: set status back to 'draft'.
begin;
update public.pillars set status = 'published' where status <> 'published';
update public.modules set status = 'published' where status <> 'published';
update public.lessons set status = 'published' where status <> 'published';
commit;
