-- 031_seed_quran_text_muyassar
-- Loads the full Quran (Uthmani Hafs, KFGQPC encoding) and التفسير الميسر (King Fahd Complex)
-- into quran_surahs / quran_ayahs, fetched by the database itself from the public
-- github.com/fawazahmed0/quran-api files. Each file's md5 must equal the copy that
-- scripts/quran/build_quran_path.py verified verse-by-verse against an independent source
-- (github.com/semarketir/quranjson): 6236/6236 verses agree. Any change upstream aborts the load.
-- Execute on the "http" extension's functions is revoked from all client roles at the end.

create extension if not exists http with schema extensions;

do $$
declare
  q jsonb; t jsonb; i jsonb; body text;
begin
  select content into body from extensions.http_get('https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quranuthmanienc.min.json');
  if md5(body) <> '23da87a671a0942c7a3d32b02ae26eb0' then raise exception 'quran text checksum mismatch'; end if;
  q := body::jsonb;
  select content into body from extensions.http_get('https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-kingfahadquranc.min.json');
  if md5(body) <> 'fd24d3bc19caeef9f6346c9a16f8730b' then raise exception 'tafsir checksum mismatch'; end if;
  t := body::jsonb;
  select content into body from extensions.http_get('https://raw.githubusercontent.com/fawazahmed0/quran-api/1/info.json');
  if md5(body) <> '69aefc9708b4a2769084c8d7618d6187' then raise exception 'info checksum mismatch'; end if;
  i := body::jsonb;

  insert into public.quran_surahs(number, name_ar, name_en, ayah_count, revelation)
  select (c->>'chapter')::smallint,
         regexp_replace(substr(c->>'arabicname', strpos(c->>'arabicname', ' ') + 1), '[ً-ْٰ]', '', 'g'),
         c->>'name', jsonb_array_length(c->'verses'), c->>'revelation'
  from jsonb_array_elements(i->'chapters') c
  on conflict (number) do update set name_ar = excluded.name_ar, name_en = excluded.name_en,
    ayah_count = excluded.ayah_count, revelation = excluded.revelation;

  create temp table _q on commit drop as
    select (x->>'chapter')::int s, (x->>'verse')::int a, btrim(x->>'text') txt from jsonb_array_elements(q->'quran') x;
  create temp table _t on commit drop as
    select (x->>'chapter')::int s, (x->>'verse')::int a, btrim(x->>'text') txt from jsonb_array_elements(t->'quran') x;
  create temp table _i on commit drop as
    select (c->>'chapter')::int s, (v->>'verse')::int a, (v->>'page')::int page, (v->>'juz')::int juz
    from jsonb_array_elements(i->'chapters') c cross join jsonb_array_elements(c->'verses') v;

  insert into public.quran_ayahs(surah, ayah, page, juz, text_uthmani, tafsir_muyassar)
  select _i.s, _i.a, _i.page, _i.juz, _q.txt, _t.txt
  from _i join _q using (s, a) join _t using (s, a)
  on conflict (surah, ayah) do update set page = excluded.page, juz = excluded.juz,
    text_uthmani = excluded.text_uthmani, tafsir_muyassar = excluded.tafsir_muyassar;

  if (select count(*) from public.quran_ayahs) <> 6236 then raise exception 'expected 6236 ayat'; end if;
end $$;

-- Lock the helper extension down instead of dropping it (a DROP needs an interactive
-- confirmation in the Supabase tooling). Nobody but the owner can call it.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p
           join pg_depend d on d.objid = p.oid and d.deptype = 'e'
           join pg_extension e on e.oid = d.refobjid and e.extname = 'http'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
