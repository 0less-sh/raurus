# Browser password recovery

> Update 2026-12-20: `@raurus/auth` was folded into `@raurus/server`; `createRaurusAuth` now lives in `@raurus/server`/`packages/server/src/auth`. The decisions below stand.

Raurus needs owner password recovery that works entirely in a browser, without shell access to the auth database. The `raurus-auth` CLI's `reset-password` and `reset-setup` recovery paths blocked removing the CLI, so browser recovery replaces them.

## Decision

- Use Better Auth's built-in password-reset token flow through `createRaurusAuth`, exposed under the configured admin path:
  - `GET/POST {adminPath}/forgot-password` requests a one-time reset link;
  - `GET/POST {adminPath}/reset-password` consumes the token and sets a new password.
- `RaurusAuthOptions.sendResetPassword` is an injected sender callback (`to`, `name`, `token`, `url`, `expiresInSeconds`). `@raurus/server` does not bundle an email provider or SMTP dependency.
  - The callback builds the URL under the configured `adminPath` and public origin (`baseURL` or request origin), not Better Auth's default `/reset-password/:token` route.
  - When omitted, the forgot-password route returns a "not configured" notice and the login page hides the recovery link.
- First-user setup claim rows use a 10-minute TTL. When setup cannot reserve the claim, it runs Better Auth's expired-verification cleanup and retries the atomic reservation once; a crashed setup therefore recovers automatically instead of requiring `raurus-auth reset-setup`.
- Remove the `raurus-auth` CLI package binary, `./cli` export, build entry, and Node-only source. Browser `/_raurus/setup` is the first-owner path, as before.

## Security behavior

- Forgot-password POSTs require the admin Origin/Fetch Metadata check and return the same generic success response for existing and unknown emails. The sender runs only for an existing owner.
- Reset tokens expire after one hour, are single-use, and are consumed atomically by Better Auth. Password length is validated by the admin form and Better Auth.
- Password reset sets `emailAndPassword.revokeSessionsOnPasswordReset: true`, invalidating existing owner sessions.
- Forgot/reset POSTs have an explicit in-memory per-client attempt limit (5 attempts per minute). The admin handler calls `auth.api.*` directly, so Better Auth's HTTP rate-limit middleware does not cover these routes.
- Invalid, expired, or reused tokens return a 400 page with a link to request a new link; sender failures return a generic 500 without exposing the token.

## Consequences

- Production deployments must configure `sendResetPassword` with a real email transport to use browser recovery. A deployment without email recovery remains locked out unless it adds recovery codes later.
- The example apps log reset links to the development server console when `NODE_ENV` is not `production`; production examples must replace that callback with a real sender.
- The in-memory attempt limit is per process, matching the existing in-memory rate-limit storage. Multi-instance deployments should enforce additional edge/proxy rate limiting.
- Defer recovery codes, magic-link login, passkey-first onboarding, OAuth/social providers, MFA, active-session management, and audit logs to [`docs/roadmap.md`](../roadmap.md).
