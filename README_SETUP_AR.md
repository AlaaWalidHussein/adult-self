# تشغيل Adult Self v0.8.6

## المتطلبات
- Node.js (يفضل إصدار LTS)
- npm

## التشغيل على Windows PowerShell
افتحي PowerShell داخل نفس المجلد الموجود فيه `package.json` ثم نفّذي:

```powershell
npm.cmd ci
npm.cmd run dev
```

افتحي عنوان Local الذي يظهر في الـ Terminal (غالبًا `http://localhost:5173/`).

## اختبار Production Build

```powershell
npm.cmd run build
```

## ملاحظات مهمة
- ملف `.env` موجود ومجهز للاتصال بمشروع Supabase الخاص بـ Adult Self.
- المفتاح الموجود Publishable Key مخصص لاتصال تطبيق المتصفح، وليس Service Role أو Secret Key.
- لا تنشري ملف `.env` في GitHub أو أي مستودع عام.
- ملف `.gitignore` يستثني `.env` بالفعل.
- ملفات migrations موجودة داخل `database/migrations`، لكن لا تعيدي تشغيل migrations القديمة على قاعدة الإنتاج بشكل عشوائي.
