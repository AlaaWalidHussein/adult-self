# قوالب إيميلات Supabase Auth (عربي)

الصقي كل قالب في Supabase Dashboard > Authentication > Emails > Templates.

| القالب في Supabase | الملف | العنوان (Subject) |
|---|---|---|
| Confirm signup | `confirm-signup.html` | أكّد إيميلك — يانع |
| Reset Password | `reset-password.html` | إعادة تعيين كلمة المرور — يانع |
| Change Email Address | `change-email.html` | تأكيد تغيير الإيميل — يانع |
| Magic Link | `magic-link.html` | رابط الدخول — يانع |
| Invite user | `invite.html` | دعوة للانضمام — يانع |
| Reauthentication | `reauthentication.html` | كود التأكيد — يانع |

المتغيرات `{{ .ConfirmationURL }}` و`{{ .Email }}` و`{{ .NewEmail }}` و`{{ .Token }}` بيملاها Supabase تلقائيًا، متغيّريهاش.
