# قوالب إيميلات Supabase Auth (عربي)

الصقي كل قالب في Supabase Dashboard > Authentication > Emails > Templates.

| القالب في Supabase | الملف | العنوان (Subject) |
|---|---|---|
| Confirm signup | `confirm-signup.html` | أكّد إيميلك — Adult Self |
| Reset Password | `reset-password.html` | إعادة تعيين كلمة المرور — Adult Self |
| Change Email Address | `change-email.html` | تأكيد تغيير الإيميل — Adult Self |
| Magic Link | `magic-link.html` | رابط الدخول — Adult Self |
| Invite user | `invite.html` | دعوة للانضمام — Adult Self |
| Reauthentication | `reauthentication.html` | كود التأكيد — Adult Self |

المتغيرات `{{ .ConfirmationURL }}` و`{{ .Email }}` و`{{ .NewEmail }}` و`{{ .Token }}` بيملاها Supabase تلقائيًا، متغيّريهاش.
