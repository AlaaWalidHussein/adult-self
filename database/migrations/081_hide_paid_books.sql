-- Alaa's request 2026-12-28: paid books come off the site. Nothing is deleted: the read policies of
-- resources and lesson_resources only show 'verified' items, so the books and their lesson links stay stored but hidden.
-- To restore: the same update with 'verified' and 'unavailable' swapped.
update public.resources set verification_status = 'unavailable'
where external_key in ('book:01ee67abe8','book:100288547d','book:135207678c','book:45128fc473','book:51f2d23469','book:619659fc67','book:9581720674','book:a1acb1b44b','book:b1b60d2a31','book:dfa0021063','book:efce12e9d3')
  and access_type = 'paid' and verification_status = 'verified';
