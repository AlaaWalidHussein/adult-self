# Auth & security tests (dev project, 2026-12-14)

Run against `adult-self-dev` with the real Supabase JS client over HTTPS (same library and publishable key the app uses). Test users were created and removed afterwards.

| Check | Result |
|---|---|
| Sign in before email confirmed | Blocked (`email_not_confirmed`) |
| Wrong password | Blocked (`invalid_credentials`) |
| Sign in with confirmed email | OK |
| Session survives reload (new client, same storage) | Restored |
| Token refresh | OK |
| Change password while signed in | OK; old password rejected, new one works |
| Sign out | Session cleared; old refresh token rejected |
| Anonymous read of profiles / call delete_my_account | Blocked (42501) |
| Upload avatar to own folder, signed URL | OK |
| Upload / read / list / delete in another user's folder | Blocked |
| Upload a non-image file | Blocked |
| Write `user_code` through the API | Blocked (42501) |
| Reschedule a task that is not yours | Blocked |
| Delete my account (files first, then RPC) | Account, profile and files removed; sign-in rejected afterwards |

## Not testable from here
- **Sign-up email and password-reset email.** The project uses Supabase's built-in email sender, which only delivers to members of the Supabase organization and is heavily rate-limited. Sign-up with any other address returns `Email address ... is invalid`. Real users can't sign up until a custom SMTP provider is configured (Auth → SMTP Settings). Production needs the same check.
- **Leaked password protection.** It's a dashboard setting (Auth → Providers → Email → "Prevent use of leaked passwords"). On Supabase it requires the Pro plan.
