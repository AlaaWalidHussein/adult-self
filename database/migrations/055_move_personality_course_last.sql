-- Moves "The Strong Personality Course" (P04-M01-L12, 6.5 hours) from 4th to last in its module, so it does not hold back
-- the lessons after it now that lessons open in order. Only order and week change; lesson ids stay. Safe to run twice.
do $$
declare v_module uuid; v_order int; v_last int;
begin
  select module_id, display_order into v_module, v_order from public.lessons where code = 'P04-M01-L12';
  select max(display_order) into v_last from public.lessons where module_id = v_module;
  if v_order is null or v_order = v_last then return; end if;
  -- Two steps because (module_id, display_order) is unique.
  update public.lessons set display_order = display_order + 100 where module_id = v_module and display_order >= v_order;
  update public.lessons set display_order = case when code = 'P04-M01-L12' then v_last else display_order - 101 end
  where module_id = v_module and display_order > 100;
  update public.lessons set suggested_week = 6 where code = 'P04-M01-L12';
  update public.lesson_resources lr set suggested_week = 6 from public.lessons l where l.id = lr.lesson_id and l.code = 'P04-M01-L12';
end $$;
