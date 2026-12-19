# @raurus/auth

Optional owner onboarding, authentication, and built-in admin surface for Raurus. Shared workspace conventions in [AGENTS.md](../../AGENTS.md). Design: [ADR-0003](../../docs/adr/0003-raurus-admin-surface.md) and [ADR-0004](../../docs/adr/0004-browser-password-recovery.md); deferred work lives in [`docs/roadmap.md`](../../docs/roadmap.md). This package reads no environment variables; callers pass configuration explicitly.

## Stack

- Better Auth 1.7 (`better-auth`, catalog-pinned) with the built-in Kysely/SQLite database adapter (accepts `node:sqlite` `DatabaseSync`, D1, or another Better Auth-supported database).
- Web `Request`/`Response` admin handler with server-rendered React JSX forms (`react-dom/server`, `react` peer dependency); no external assets or client bundle.
- `@raurus/server` types for the `authorize` seam and content repository reads.

## Layout

- `src/admin.ts` — `createRaurusAuth` builds Better Auth with signup disabled, session/cookie/rate-limit defaults, the configurable admin prefix (default `/_raurus`), lazy schema migration, password-reset sender wiring, and the built-in setup/login/recovery/dashboard/session/logout handler.
- `src/authorize.ts` — `ensureAuthSchema` (memoized Better Auth programmatic migrations) and `createRaurusAuthorize(auth, { publicReads?, publicDocs? })`.
- `src/html.tsx` — React JSX setup, login, forgot/reset password, dashboard, and notice pages rendered with `renderToStaticMarkup`; pages link `${path}/style.css`.
- `src/admin.css` — admin surface stylesheet served at `GET {path}/style.css` and loaded via `?raw`/build-time text import.
- `src/auth.test.ts` — route state machine, first-user claim races, login/logout, browser password recovery, CSRF/origin checks, dashboard rendering, and authorizer tests.

## Behavior

- `createRaurusAuth({ database, content?, path?, baseURL, secret, trustedOrigins?, setupToken?, sendResetPassword?, appName?, cookiePrefix?, publicReads?, publicDocs? })` returns `{ auth, fetch, authorize, ensureSchema, adminPath }`. `baseURL` and `secret` are required explicit parameters; the package reads no env variables. `content` supplies `listPages`/`listPlaceholders` for the v1 dashboard; without it the dashboard returns a 500 notice. `sendResetPassword` receives `{ to, name, token, url, expiresInSeconds }`; omitting it disables browser recovery.
- Routes under `path` (default `/_raurus`): `GET {path}` redirects by state; `GET/POST {path}/setup` handles the first owner; `GET/POST {path}/login`; `GET/POST {path}/forgot-password`; `GET/POST {path}/reset-password`; `GET {path}/dashboard`; `GET {path}/session` returns `{ authenticated, canEdit }`; `POST {path}/logout`. `GET {path}/setup` and `/login` redirect to setup, login, or dashboard according to user/session state.
- The content API defaults to `/_raurus/api` under the default admin prefix; apps mount it separately from this admin handler via `@raurus/server`'s `fetch`. `adminPath` and the content API's `path` remain independently configurable.
- First-user setup requires the one-time token (`setupToken` option or a generated process-local token printed once to the console), checks the token in constant time, validates name/email/password, reserves a Better Auth verification claim atomically (10-minute TTL; retries after Better Auth cleans an expired claim), rechecks the zero-user invariant, creates the user + credential account, releases the claim, signs in via Better Auth, and redirects to the dashboard with session cookies. Setup POST returns 409 once an owner exists. No Better Auth sign-up route is exposed.
- Browser password recovery uses Better Auth's reset token flow: forgot-password returns the same generic success page for existing and unknown emails and calls `sendResetPassword` only for an existing owner; reset-password consumes the one-hour single-use token, sets the new password, revokes existing sessions via `revokeSessionsOnPasswordReset`, and redirects to login. Both POST routes use the Origin/Fetch Metadata guard and an explicit per-client in-memory attempt limit (5/minute). Invalid/expired/reused tokens return 400 with a request-new-link action.
- Sessions use Better Auth defaults with `HttpOnly`/`SameSite=Lax` cookies (`Secure` follows `baseURL`), 7-day expiry, 24-hour update age, `raurus` cookie prefix, signup disabled, and in-memory rate limiting. Unsafe admin POSTs require an allowed Origin or same-origin/none Fetch Metadata; pages send `Referrer-Policy: same-origin` so same-origin form POSTs do not produce `Origin: null`.
- Dashboard v1 shows the derived page list and the selected page's Placeholder overview (ids, types, text/link/image summaries). No editing controls, asset library, or account management are included.
- Better Auth tables migrate lazily through `ensureAuthSchema` (`getMigrations().runMigrations()`); `ensureSchema` is exported for eager startup.
- `createRaurusAuthorize` allows public page/asset reads by default, requires a session for all writes and docs (unless `publicDocs`), and returns `{ allowed: false, status: 401 }` when unauthenticated.

## Standards

- Keep Better Auth out of `@raurus/server`; this package is the optional integration. Keep the runtime source framework-agnostic (`Request`/`Response` only), Web-API-only with no Node built-ins (tests may use `node:sqlite` for in-memory databases), and free of environment-variable reads.
- Interpolate user-controlled text through React children/attributes (escaped by React) and keep CSP (`style-src 'self'`), no-store, nosniff, and referrer headers on HTML/admin responses. Never expose a public signup route or open first-user setup after the owner exists.
- Keep the admin prefix configurable and URL-encoded in framework route files (`%5Fraurus` in vinext/Next private folders; `[_]raurus` in TanStack Router), including nested content API routes (`%5Fraurus/api`, `[_]raurus/api`). Do not hardcode it in links or redirects.
- In vinext App Router, route handlers build under the `react-server` condition where `react-dom/server` is blocked; keep `react-dom` in `serverExternalPackages` so the runtime loads the Node server renderer.
- Defer dashboard/auth extensions (asset library, users/roles, recovery codes, magic links/OAuth, draft/publish) to `docs/roadmap.md`.
- Use Changesets at the repo root for public changes.

## Testing

- `pnpm --filter @raurus/auth test` builds `@raurus/server`, then runs Node tests against in-memory SQLite and a memory content repository; `pnpm --filter @raurus/auth typecheck` checks types.
- Cover setup lock/race and expired-claim recovery, token rejection, login/logout cookie behavior, password-reset sender/token/session-revocation/rate-limit behavior, cross-site rejection, redirects, custom admin paths, dashboard content, and authorizer decisions whenever routes or auth options change.
