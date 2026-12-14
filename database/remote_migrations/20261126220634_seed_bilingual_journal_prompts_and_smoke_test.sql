-- Production migration 20261126220634 (seed_bilingual_journal_prompts_and_smoke_test)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

insert into public.journal_prompts(prompt_text,category,cadence,display_order,is_published) values
('{"en":"What is taking up most of my thoughts today?","ar":"إيه أكتر حاجة واخدة مساحة من تفكيري النهارده؟"}','self_awareness','daily',1,true),
('{"en":"What emotion did I experience most today, and what might have contributed to it?","ar":"إيه أكتر شعور عشته النهارده، وإيه اللي ممكن يكون ساهم فيه؟"}','emotions','daily',2,true),
('{"en":"What do I need right now, without judging that need?","ar":"أنا محتاجة إيه دلوقتي، من غير ما أحكم على احتياجي؟"}','self_awareness','anytime',3,true),
('{"en":"What is one small thing I appreciate today?","ar":"إيه حاجة صغيرة أنا ممتنة لوجودها النهارده؟"}','gratitude','daily',4,true),
('{"en":"When did I feel most like myself this week?","ar":"إمتى حسيت إني على طبيعتي أكتر خلال الأسبوع ده؟"}','self_awareness','weekly',5,true),
('{"en":"What challenged me this week, and what did I learn from it?","ar":"إيه اللي كان صعب عليّا الأسبوع ده، وإيه اللي اتعلمته منه؟"}','growth','weekly',6,true),
('{"en":"What boundary would help me protect my time or energy?","ar":"إيه الحد اللي ممكن يساعدني أحافظ على وقتي أو طاقتي؟"}','relationships','anytime',7,true),
('{"en":"What is something I handled better than I expected?","ar":"إيه حاجة تعاملت معاها أحسن مما كنت متوقعة؟"}','growth','anytime',8,true),
('{"en":"What can I let go of for tonight?","ar":"إيه حاجة أقدر أسيبها من إيدي الليلة دي؟"}','emotions','daily',9,true),
('{"en":"What matters most to me in the coming week?","ar":"إيه أهم حاجة بالنسبالي في الأسبوع الجاي؟"}','weekly_review','weekly',10,true),
('{"en":"What would make tomorrow a little easier?","ar":"إيه حاجة ممكن تخلي بكرة أسهل شوية؟"}','general','daily',11,true),
('{"en":"What do I want to remember about this season of my life?","ar":"إيه اللي أحب أفتكره عن المرحلة دي من حياتي؟"}','self_awareness','anytime',12,true)
on conflict do nothing;

do $$
declare
  v_user uuid;
  v_entry uuid;
  v_streak integer;
begin
  select id into v_user from auth.users order by created_at limit 1;
  if v_user is null then
    raise notice 'Journal smoke test skipped: no auth user exists';
    return;
  end if;
  perform set_config('request.jwt.claim.sub',v_user::text,true);

  insert into public.user_journal_entries(user_id,entry_date,entry_type,title,content,mood,energy_level,stress_level)
  values(v_user,current_date,'daily_reflection','Test entry','Private journal test','good',4,2)
  returning id into v_entry;

  update public.user_journal_entries set is_favorite=true,gratitude='Test gratitude'
  where id=v_entry and user_id=v_user;

  if not exists(select 1 from public.user_journal_entries where id=v_entry and is_favorite=true) then
    raise exception 'Journal update failed';
  end if;

  v_streak:=public.get_journal_streak(current_date);
  if v_streak<1 then raise exception 'Journal streak should be at least 1'; end if;

  raise exception using message='ROLLBACK_JOURNAL_TEST';
exception when others then
  if sqlerrm='ROLLBACK_JOURNAL_TEST' then
    raise notice 'Journal smoke test passed; test entry rolled back';
  else raise;
  end if;
end;
$$;
