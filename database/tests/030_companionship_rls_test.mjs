// RLS + behaviour test for the Quran & Sunnah path (migration 030). Run against adult-self-dev only:
// SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... node database/tests/030_companionship_rls_test.mjs
// Needs two confirmed test users cp-a@test.local / cp-b@test.local with the password below.
import { createClient } from '@supabase/supabase-js';
const URL=process.env.SUPABASE_URL, K=process.env.SUPABASE_PUBLISHABLE_KEY; // dev project only
const mk=()=>createClient(URL,K,{auth:{persistSession:false}});
let pass=0,fail=0; const ok=(c,m)=>{c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+m)};
const anon=mk();
let r=await anon.from('quran_ayahs').select('surah,ayah,text_uthmani').eq('surah',1).order('ayah'); ok(r.data?.length===7,'anon reads Al-Fatiha (7 ayat)');
r=await anon.from('companionship_items').select('id').limit(100); ok(r.data?.length===87,'anon reads 87 published items');
r=await anon.from('companionship_plans').select('*'); ok((r.data||[]).length===0,'anon sees no plans');
r=await anon.from('companionship_days').insert({user_id:'00000000-0000-0000-0000-000000000000',day:'2026-12-14'}); ok(!!r.error,'anon cannot insert days');
r=await anon.from('quran_ayahs').update({text_uthmani:'x'}).eq('surah',1).eq('ayah',1).select(); ok(!!r.error || (r.data||[]).length===0,'anon cannot modify Quran text');
const A=mk(),B=mk();
const a=await A.auth.signInWithPassword({email:'cp-a@test.local',password:'Test-Path-2026!x'}); ok(!a.error,'user A signs in '+(a.error?.message||''));
const b=await B.auth.signInWithPassword({email:'cp-b@test.local',password:'Test-Path-2026!x'}); ok(!b.error,'user B signs in');
const ua=a.data.user.id, ub=b.data.user.id;
r=await A.from('companionship_plans').upsert({user_id:ua,size:'short',components:['tilawa','tadabbur','sunnah'],recitation_pages:1,intention:'اختبار',days:[0,1,2,3,4,5,6]},{onConflict:'user_id'}).select().single(); ok(!r.error,'A saves plan '+(r.error?.message||''));
r=await A.from('companionship_plans').upsert({user_id:ua,components:['tilawa','points']},{onConflict:'user_id'}); ok(!!r.error,'unknown component rejected');
r=await A.from('companionship_days').upsert({user_id:ua,day:'2026-12-14',mode:'busy',done:['tadabbur'],reflection:'سطر خاص'},{onConflict:'user_id,day'}); ok(!r.error,'A saves day '+(r.error?.message||''));
r=await B.from('companionship_days').select('*'); ok((r.data||[]).length===0,'B cannot read A days');
r=await B.from('companionship_plans').select('*'); ok((r.data||[]).length===0,'B cannot read A plan');
r=await B.from('companionship_days').upsert({user_id:ua,day:'2026-12-15',mode:'normal'}); ok(!!r.error,'B cannot write days for A');
r=await B.from('companionship_days').update({reflection:'hacked'}).eq('user_id',ua).select(); ok((r.data||[]).length===0,'B cannot update A rows');
r=await A.from('companionship_weekly_reviews').upsert({user_id:ua,week_start:'2026-12-12',touched:'x',size_after:'medium'},{onConflict:'user_id,week_start'}); ok(!r.error,'A saves weekly review');
r=await B.from('companionship_weekly_reviews').select('*'); ok((r.data||[]).length===0,'B cannot read A review');
r=await A.from('companionship_reports').insert({user_id:ua,item_ref:'sunnah:siwak',note:'اختبار بلاغ'}); ok(!r.error,'A reports an item '+(r.error?.message||''));
r=await A.from('companionship_reports').insert({user_id:ua,item_ref:'x',note:'y',status:'fixed'}); ok(!!r.error,'A cannot set report status');
r=await B.from('companionship_reports').select('*'); ok((r.data||[]).length===0,'B cannot read A reports');
r=await A.from('companionship_items').update({status:'draft'}).eq('id','sunnah:siwak').select(); ok(!!r.error||(r.data||[]).length===0,'user cannot edit items');
r=await A.from('companionship_plans').update({size:'medium'}).eq('user_id',ua).select().single(); ok(r.data && r.data.size_changed_at>r.data.created_at,'size change stamps size_changed_at');
r=await A.from('user_points_ledger').select('*').eq('user_id',ua); ok((r.data||[]).length===0,'path gives no points');
console.log(`\n${pass} passed, ${fail} failed`);
