# نشر Adult Self على الإنترنت (Cloudflare + دومين + Resend)

ليه Cloudflare؟ حساب واحد فيه الدومين بسعر التكلفة، والـ DNS، والاستضافة مجانًا، ومسموح بالاستخدام التجاري
(عكس Vercel Hobby اللي مقصور على الاستخدام الشخصي غير التجاري).
الريبو فيه بالفعل `wrangler.jsonc` و`public/_headers`، وكمان `vercel.json` لو حبيتي Vercel بعدين.

## 1) حساب Cloudflare + الدومين (محتاج كارت)
1. https://dash.cloudflare.com/sign-up
2. من القايمة: **Domain Registration > Register Domains**، دوري على الاسم واشتري (‎.com حوالي 10–11 دولار في السنة).

## 2) ربط الريبو والاستضافة
1. **Workers & Pages > Create > Import a repository** واربطي GitHub واختاري `adult-self`.
2. الإعدادات:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - **Build variables** (مهم تكون Build مش Runtime):
     - `VITE_SUPABASE_URL` = `https://bjaktmqlfbfksrqtleoi.supabase.co`
     - `VITE_SUPABASE_PUBLISHABLE_KEY` = نفس المفتاح اللي في ملف `.env` عندك (مفتاح publishable، مش service_role أبدًا)
3. Deploy. هيطلعلك رابط `adult-self.<اسم-حسابك>.workers.dev`.
4. **Settings > Domains & Routes > Add > Custom domain**: اكتبي الدومين (ومعاه `www` لو حابة).
كل merge على `main` بعد كده بينشر لوحده.

## 3) Supabase: روابط الدخول
Supabase Dashboard > مشروع `adult-self-platform` > **Authentication > URL Configuration**:
- Site URL: `https://الدومين`
- Redirect URLs:
  - `https://الدومين/**`
  - `https://www.الدومين/**`
  - `https://adult-self.<اسم-حسابك>.workers.dev/**`
  - `http://localhost:5173/**`

## 4) Resend (إيميلات التأكيد واستعادة كلمة المرور)
1. https://resend.com/signup
2. **Domains > Add domain**: اكتبي `mail.الدومين` (Resend بينصح بدومين فرعي)، واختاري **Sign in to Cloudflare** علشان يضيف سجلات DNS لوحده. استني لحد ما يبقى Verified.
3. **Integrations > Supabase > Connect**: اختاري مشروع `adult-self-platform`. ده بيعمل API key ويحطه في SMTP بتاع Supabase لوحده، من غير ما حد ينسخ مفاتيح.
   - البديل اليدوي: API key بصلاحية Sending access بس، وفي Supabase **Authentication > Emails > SMTP Settings**:
     Host `smtp.resend.com`، Port `465`، Username `resend`، Password = المفتاح (يتلصق هناك بس، مش في الشات).
4. في SMTP Settings: Sender email `no-reply@mail.الدومين`، Sender name `Adult Self`.
5. **Authentication > Rate Limits**: ارفعي "emails per hour" لـ 100 مثلًا.

## 5) قوالب الإيميلات العربي
الملفات في `supabase/email-templates/` وجدول العناوين في `README_AR.md` هناك.
**Authentication > Emails > Templates**: لكل قالب الصقي العنوان والـ HTML.

## 6) الاختبار
بعد ما الخطوات دي تخلص، Claude بيعمل اختبار شامل على الإنتاج (تسجيل، تأكيد إيميل، استعادة كلمة مرور، وكل المزايا) ويكتب تقرير.
