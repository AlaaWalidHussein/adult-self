-- Production migration 20261126220447 (add_habit_reminder_updated_at_and_smoke_test)
-- Exported read-only from supabase_migrations.schema_migrations on 2026-12-14.
-- ALREADY APPLIED on production. Do not re-run.

create trigger set_user_habits_updated_at
before update on public.user_habits
for each row execute function public.set_updated_at();
create trigger set_user_habit_logs_updated_at
before update on public.user_habit_logs
for each row execute function public.set_updated_at();
create trigger set_user_reminders_updated_at
before update on public.user_reminders
for each row execute function public.set_updated_at();

do $$
declare
  v_user uuid;
  v_habit uuid;
  v_reminder uuid;
  v_log public.user_habit_logs;
  v_snoozed public.user_reminders;
  v_closed public.user_reminders;
begin
  select id into v_user from auth.users order by created_at limit 1;
  if v_user is null then
    raise notice 'Habits/reminders smoke test skipped: no auth user exists';
    return;
  end if;
  perform set_config('request.jwt.claim.sub',v_user::text,true);

  insert into public.user_habits(user_id,title,frequency_type,schedule,reminder_enabled)
  values(v_user,'{"en":"Smoke habit","ar":"عادة اختبار"}','selected_days','{"days":[1,3,5]}',true)
  returning id into v_habit;

  v_log:=public.log_habit_occurrence(v_habit,current_date,'completed',1,'test completion');
  if v_log.status<>'completed' then raise exception 'Habit completion logging failed'; end if;
  v_log:=public.log_habit_occurrence(v_habit,current_date,'skipped',null,'changed mind');
  if v_log.status<>'skipped' then raise exception 'Habit log upsert failed'; end if;

  insert into public.user_reminders(user_id,habit_id,title,remind_at,snooze_minutes)
  values(v_user,v_habit,'{"en":"Smoke reminder","ar":"تذكير اختبار"}',now()-interval '1 minute',10)
  returning id into v_reminder;

  v_snoozed:=public.snooze_reminder(v_reminder);
  if v_snoozed.status<>'snoozed' or v_snoozed.snooze_count<>1 then
    raise exception 'Reminder snooze failed';
  end if;
  v_closed:=public.update_reminder_status(v_reminder,'dismissed');
  if v_closed.status<>'dismissed' then raise exception 'Reminder dismissal failed'; end if;

  raise exception using message='ROLLBACK_HABITS_TEST';
exception when others then
  if sqlerrm='ROLLBACK_HABITS_TEST' then
    raise notice 'Habits/reminders smoke test passed; test rows rolled back';
  else raise;
  end if;
end;
$$;
