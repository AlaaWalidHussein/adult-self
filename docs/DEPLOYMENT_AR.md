# نشر Adult Self على الإنترنت ببلاش (من غير ما ندفع أي حاجة)

الخطة المجانية:
- **الاستضافة:** Cloudflare Workers المجاني، والرابط هيكون `adult-self.<اسم-تختاريه>.workers.dev`. مش محتاج كارت.
- **الإيميلات:** Gmail مجاني مخصوص للموقع، وSupabase يبعت منه عن طريق SMTP. مش محتاج دومين.
- الريبو فيه بالفعل `wrangler.jsonc` و`public/_headers` (وكمان `vercel.json` لو احتجناه بعدين).

القيود اللي لازم تعرفيها:
- الرابط هيبقى طويل شوية (workers.dev) بدل دومين خاص. ممكن نضيف دومين في أي وقت بعدين.
- Gmail العادي بيسمح بحوالي ٥٠٠ إيميل في اليوم، وSupabase نفسه بيحدد ٣٠ إيميل في الساعة (ينفع نغيّره). ده كفاية جدًا للبداية.
- الإيميلات هتوصل من عنوان Gmail (مثلًا adultself.app@gmail.com) مش من عنوان باسم الموقع.
- لو حصل إرسال كتير جدًا فجأة، Google ممكن يوقف الإرسال من الحساب مؤقتًا. علشان كده نعمل حساب Gmail جديد للموقع بس، مش إيميلك الشخصي.

## 1) حساب Cloudflare (ببلاش، من غير كارت)
1. https://dash.cloudflare.com/sign-up
2. أول ما تفتحي **Workers & Pages** هيطلب منك تختاري اسم فرعي للحساب (subdomain)، ده اللي هيظهر في الرابط. اختاري اسم قصير، مثلًا `adultself`.

## 2) ربط الريبو والاستضافة
1. **Workers & Pages > Create > Import a repository** واربطي GitHub واختاري `adult-self`.
2. الإعدادات:
   - Project name: `adult-self`
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - **Build variables** (مهم تكون Build مش Runtime):
     - `VITE_SUPABASE_URL` = `https://bjaktmqlfbfksrqtleoi.supabase.co`
     - `VITE_SUPABASE_PUBLISHABLE_KEY` = نفس المفتاح اللي في ملف `.env` عندك (مفتاح publishable، مش service_role أبدًا)
3. Deploy. هيطلعلك رابط `adult-self.<الاسم-الفرعي>.workers.dev`.
كل merge على `main` بعد كده بينشر لوحده.

## 3) Supabase: روابط الدخول
Supabase Dashboard > مشروع `adult-self-platform` > **Authentication > URL Configuration**:
- Site URL: `https://adult-self.<الاسم-الفرعي>.workers.dev`
- Redirect URLs:
  - `https://adult-self.<الاسم-الفرعي>.workers.dev/**`
  - `http://localhost:5173/**`

## 4) الإيميلات عن طريق Gmail (ببلاش)
1. اعملي حساب Gmail جديد للموقع: https://accounts.google.com/signup
2. فعّلي التحقق بخطوتين للحساب الجديد: https://myaccount.google.com/signinoptions/twosv
3. اعملي **App password**: https://myaccount.google.com/apppasswords (اكتبي اسم زي `Supabase`). هيديكي ١٦ حرف. **متبعتيهوش في الشات** ومتحفظيهوش في أي ملف.
4. في Supabase: **Authentication > Emails > SMTP Settings** > Enable custom SMTP:
   - Sender email: إيميل Gmail الجديد نفسه
   - Sender name: `Adult Self`
   - Host: `smtp.gmail.com`
   - Port: `465`
   - Username: إيميل Gmail الجديد
   - Password: الـ App password (الـ ١٦ حرف من غير مسافات)
5. **Authentication > Rate Limits**: سيبي "emails per hour" على ٣٠ في الأول.

## 5) قوالب الإيميلات العربي
الملفات في `supabase/email-templates/` وجدول العناوين في `README_AR.md` هناك.
**Authentication > Emails > Templates**: لكل قالب الصقي العنوان والـ HTML.

## 6) الاختبار
بعد ما الخطوات دي تخلص، Claude بيعمل اختبار شامل على الإنتاج (تسجيل، تأكيد إيميل، استعادة كلمة مرور، وكل المزايا) ويكتب تقرير.

## لو حبينا دومين بعدين (اختياري، مدفوع)
اشتري دومين من Cloudflare، وضيفيه من **Settings > Domains & Routes > Custom domain**، وبعدها نقدر ننقل الإيميلات لـ Resend علشان تيجي من عنوان باسم الموقع.
