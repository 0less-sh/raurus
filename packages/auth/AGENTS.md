# @raurus/auth

Optional owner onboarding, authentication, and built-in admin surface for Raurus. Shared workspace conventions in [AGENTS.md](../../AGENTS.md). Design: [ADR-0003](../../docs/adr/0003-raurus-admin-surface.md); deferred work lives in [`docs/roadmap.md`](../../docs/roadmap.md).

## Stack

- Better Auth 1.7 (`better-auth`, catalog-pinned) with the built-in Kysely/SQLite database adapter (accepts `node:sqlite` `DatabaseSync`, D1, or another Better Auth-supported database).
- Web `Request`/`Response` admin handler with server-rendered HTML forms; no external assets or client bundle.
- `@raurus/server` types for the `authorize` seam and content repository reads.

## Layout

- `src/admin.ts` — `createRaurusAuth` builds Better Auth with signup disabled, session/cookie/rate-limit defaults, the configurable admin prefix (default `/_raurus`), lazy schema migration, and the built-in setup/login/dashboard/session/logout handler.
- `src/authorize.ts` — `ensureAuthSchema` (memoized Better Auth programmatic migrations) and `createRaurusAuthorize(auth, { publicReads?, publicDocs? })`.
- `src/html.ts` — escaped setup, login, dashboard, and notice pages with inline CSS.
- `src/cli.ts` — Node-only `raurus-auth` CLI (`setup`, `reset-password`, `reset-setup`) for local database recovery; uses `node:sqlite`.
- `src/auth.test.ts` — route state machine, first-user claim races, login/logout, CSRF/origin checks, dashboard rendering, and authorizer tests.

## Behavior

- `createRaurusAuth({ database, content?, path?, baseURL?, secret?, trustedOrigins?, setupToken?, appName?, cookiePrefix?, publicReads?, publicDocs? })` returns `{ auth, fetch, authorize, ensureSchema, adminPath }`. `content` supplies `listPages`/`listPlaceholders` for the v1 dashboard; without it the dashboard returns a 500 notice.
- Routes under `path` (default `/_raurus`): `GET {path}` redirects by state; `GET/POST {path}/setup` handles the first owner; `GET/POST {path}/login`; `GET {path}/dashboard`; `GET {path}/session` returns `{ authenticated, canEdit }`; `POST {path}/logout`. `GET {path}/setup` and `/login` redirect to setup, login, or dashboard according to user/session state.
- The content API defaults to `/_raurus/api` under the default admin prefix; apps mount it separately from this admin handler via `@raurus/server`'s `fetch`. `adminPath` and the content API's `path` remain independently configurable.
- First-user setup requires the one-time token (`setupToken`, `RAURUS_SETUP_TOKEN`, or a generated process-local token printed once to the console), checks the token in constant time, validates name/email/password, reserves a Better Auth verification claim atomically, rechecks the zero-user invariant, creates the user + credential account, releases the claim, signs in via Better Auth, and redirects to the dashboard with session cookies. Setup POST returns 409 once an owner exists. No Better Auth sign-up route is exposed.
- Sessions use Better Auth defaults with `HttpOnly`/`SameSite=Lax` cookies (`Secure` follows `baseURL`), 7-day expiry, 24-hour update age, `raurus` cookie prefix, signup disabled, and in-memory rate limiting. Unsafe admin POSTs require an allowed Origin or same-origin/none Fetch Metadata; pages send `Referrer-Policy: same-origin` so same-origin form POSTs do not produce `Origin: null`.
- Dashboard v1 shows the derived page list and the selected page's Placeholder overview (ids, types, text/link/image summaries). No editing controls, asset library, or account management are included.
- Better Auth tables migrate lazily through `ensureAuthSchema` (`getMigrations().runMigrations()`); `ensureSchema` is exported for eager startup. Password reset CLI updates the credential account hash and revokes existing sessions.
- `createRaurusAuthorize` allows public page/asset reads by default, requires a session for all writes and docs (unless `publicDocs`), and returns `{ allowed: false, status: 401 }` when unauthenticated.

## Standards

- Keep Better Auth out of `@raurus/server`; this package is the optional integration. Keep the admin handler framework-agnostic (`Request`/`Response` only) and avoid Node built-ins outside `src/cli.ts`.
- Render user-controlled values through `escapeHtml`; keep CSP, no-store, nosniff, and referrer headers on HTML/admin responses. Never expose a public signup route or open first-user setup after the owner exists.
- Keep the admin prefix configurable and URL-encoded in framework route files (`%5Fraurus` in vinext/Next private folders; `[_]raurus` in TanStack Router), including nested content API routes (`%5Fraurus/api`, `[_]raurus/api`). Do not hardcode it in links or redirects.
- Defer dashboard/auth extensions (asset library, users/roles, magic links/OAuth, draft/publish) to `docs/roadmap.md`.
- Use Changesets at the repo root for public changes.

## Testing

- `pnpm --filter @raurus/auth test` builds `@raurus/server`, then runs Node tests against in-memory SQLite and a memory content repository; `pnpm --filter @raurus/auth typecheck` checks types.
- Cover setup lock/race, token rejection, login/logout cookie behavior, cross-site rejection, redirects, dashboard content, and authorizer decisions whenever routes or auth options change.
