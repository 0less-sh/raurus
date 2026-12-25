---
"@raurus/server": minor
---

Simplify first-owner setup to ask only for the setup token, email, and password. The owner display name required by Better Auth is derived from the email local part (also supplied to `sendResetPassword`) instead of a separate name field, and a submitted `name` is ignored.
