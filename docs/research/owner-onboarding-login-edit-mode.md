# Research: owner onboarding, login, and Raurus Edit mode

> **Status (2026-12-18): implemented; updated 2026-12-31.** The first-user setup, login/logout, admin dashboard, owner launcher, and Drawer close/exit flow now ship via `@raurus/server`, `@raurus/core`, and the framework bindings (`@raurus/react`, `@raurus/vue`), with shared server-backed Page hooks over `@raurus/client`; see [ADR-0003](../adr/0003-raurus-admin-surface.md). `@raurus/auth` was later folded into `@raurus/server` (2026-12-20). The `examples/tanstack-start` example referenced below is now `examples/tstart` (Node) and `examples/tstart-cf` (Cloudflare). The note remains the research record.
>
> **Direction update (2026-12-18):** Product review replaced the live-page owner toolbar recommendation in §3 with a reserved admin namespace, a built-in admin surface, and a floating Edit-mode launcher. See [ADR-0003](../adr/0003-raurus-admin-surface.md) for the decision and [the roadmap](../roadmap.md) for deferred work. Browser password recovery replaced the CLI recovery path; see [ADR-0004](../adr/0004-browser-password-recovery.md). Later decisions supersede more of the recommendations below: Draft/Published page snapshots ([ADR-0005](../adr/0005-draft-published-page-snapshots.md)), Drawer position modes and autosave-only footer ([ADR-0006](../adr/0006-drawer-position-modes-and-controls.md)), client-side Dashboard editing ([ADR-0007](../adr/0007-client-side-dashboard-editing.md)), Browser editing without a server ([ADR-0008](../adr/0008-browser-editing-without-server.md)), separate Browser editing framework adapters ([ADR-0009](../adr/0009-separate-browser-framework-adapters.md)), dynamic paths/i18n ([ADR-0010](../adr/0010-dynamic-paths-and-i18n.md)), and separate Raurus UI theme switching ([ADR-0011](../adr/0011-separate-raurus-ui-theme.md)). Owner Edit mode ships the Launcher plus double-click entry and Escape exit rather than a toolbar. The evidence, alternatives, and references below remain the research record.

Research date: 2026-12-17. Repository commit: `0cb6523`. Question: how should a website owner using Raurus set up the first Raurus user, log in, and switch to Raurus **Edit mode**, and what should Raurus ship or document so that integration DX is minimal and secure?

Evidence is from the repository (`docs/adr/0002-fetch-first-backend-server.md`, `packages/server/`, `packages/core/`, `packages/react/`, `examples/`) and from primary external documentation, standards, and product docs listed under [References](#references), all accessed 2026-12-17. Raurus domain vocabulary follows `CONTEXT.md`: **Placeholder**, **Placeholder store**, **Provider**, **Editable field**, **Edit mode**, **Selection**, **Editing**, **IdTooltip**, **Drawer**, and **Mirror editing** (`CONTEXT.md:7-25`).

## Current state

### Server: fetch-first, stateless, no built-in auth

- `createRaurusServer` accepts only `path`, `storage`, `database`, `upload`, `maxBodyBytes`, and `docs` (`packages/server/src/server.ts:45-59`). `RaurusServer` exposes one `fetch(request)` function (`server.ts:57-59`, `:212-245`).
- `fetch` first gives `UploadHandlingStorage` a chance to fulfill a signed local upload PUT, then forwards the request to the oRPC `OpenAPIHandler`, and maps unmatched requests to a 404 JSON error (`server.ts:208-244`). There is no middleware chain, authenticated request context, session lookup, or authorization callback.
- Routes are fixed (`packages/server/src/router.ts`): `GET {path}/pages/{pageId}` (`router.ts:97-122`), `PUT`/`DELETE {path}/pages/{pageId}/placeholders/{placeholderId}` (`router.ts:124-173`), `POST {path}/assets` (`router.ts:175-245`), `POST {path}/assets/{assetId}/complete` (`router.ts:247-301`), and `GET`/`DELETE {path}/assets/{assetId}` (`router.ts:303-389`). Placeholder writes are last-write-wins (`router.ts:139-150`, ADR at `docs/adr/0002-fetch-first-backend-server.md:203`).
- `ContentRepository` stores Placeholder data and asset metadata only; it has no user, session, token, or setup-state methods (`packages/server/src/database/types.ts:23-33`). Valibot schemas cover Placeholder and asset payloads only (`packages/server/src/schemas.ts:1-165`).
- The ADR explicitly defers auth: "Authentication/authorization is not in the core handler. These routes can mutate content, so deployments must wrap `server.fetch` with app middleware/hooks ... A future optional operation-aware authorizer can live behind the same seam." (`docs/adr/0002-fetch-first-backend-server.md:202`). `packages/server/AGENTS.md:35` repeats that auth is not built in and deployments must wrap `server.fetch`.
- Scalar/OpenAPI docs are public by default at `{path}/docs` and `{path}/spec.json` (`packages/server/src/server.ts:36-43, 123-138, 190-206`; `packages/server/AGENTS.md:21-22`).
- Local development uses `@raurus/server/storage/local` and `@raurus/server/database/local` (`examples/vinext/lib/raurus-server.ts:16-31`; `examples/vinext/README.md:7`). Local upload PUTs are authorized by an HMAC-signed, expiring upload URL and `upload.maxBytes`, not by a user session (`docs/adr/0002-fetch-first-backend-server.md:71-75`; `docs/research/local-development-adapters.md`).
- There is no auth implementation anywhere in the repository today; a search for auth/session/cookie/login finds only the deferral statements above and the field name `author` in package metadata.

### Client: Provider owns Edit mode and an in-memory Placeholder store

- `<raurus-provider>` / `RaurusProvider` owns **Edit mode**, **Selection**, **Editing**, and the **Placeholder store** (`CONTEXT.md:9-15`; `packages/react/src/components/provider.tsx:39-123`). The store is an in-memory `Map<string, Data>` seeded once from `initialPlaceholders` at primitive API creation (`packages/core/src/ui/raurus/api.ts:49-53`). Updates to the `initialPlaceholders` option later do not rebuild that map.
- `enableEdit` drives Edit mode through the primitive state and `sync` (`packages/core/src/ui/raurus/index.ts:20-43`). When `enableEdit` is present (even `false`), `setEditMode` returns `false` and Edit mode is controlled by the option (`api.ts:165-174`); removing the `enable-edit` attribute turns Edit mode off (`api.ts:57-63`; `CONTEXT.md:15`). When the attribute/option is absent, `setEditMode(true/false)` toggles Edit mode.
- `RaurusProvider` forwards `enableEdit`, `initialPlaceholders`, `onEditModeChange`, `onSelectedChange`, `onEditingChange`, `onPlaceholderChange`, and `resolveImage` (`packages/react/src/components/provider.tsx:39-75`). It exposes `useRaurus()` (`provider.tsx:125-132`), and mounts one `RaurusIdTooltip` and one `RaurusDrawer` (`provider.tsx:97-119`); the core parts gate their visible state by `editMode` (`packages/core/src/ui/raurus/slots/drawer.ts:80-86`; `slots/id-tooltip.ts:6-19`).
- `onPlaceholderChange` dispatches before updating the Placeholder store and can cancel the change by returning `true` from the callback (`packages/core/src/ui/raurus/api.ts:136-161`). `resolveImage(file)` delegates to the configured resolver and defaults to reading a local data URL (`api.ts:211-218`; `packages/core/src/ui/raurus/types.ts:38-43`). Image import in the Drawer calls `resolveImage`, then upserts an image Placeholder with the returned URL (`packages/core/src/ui/raurus/slots/drawer.ts:419-493`).
- On first bind, an Editable field hydrates from existing Placeholder data when present; otherwise it captures the rendered DOM content and calls `upsertPlaceholder(id, data, "editable")` (`packages/core/src/ui/raurus/slots/editable.ts:64-76`). Because `setPlaceholder` dispatches `onPlaceholderChange` for every non-identical upsert (`api.ts:136-161`), this initial DOM capture also invokes `onPlaceholderChange`, before any user edit and even when Edit mode is off. A naive callback that immediately `PUT`s each change to the API would therefore write Placeholders on page load.
- The Drawer's footer contains a `Save changes` button (`packages/core/src/ui/raurus/slots/drawer.ts:137-146`), but no click listener or save callback is wired in core; edits commit live to the Placeholder store through Mirror editing (`api.ts:136-161`; `drawer.ts:275-291`; `CONTEXT.md:25`). There is no dirty tracking, save status, retry, or persistence in Raurus client packages.
- `RaurusEditable` derives a Placeholder id from `id`, `placeholderId`, or the target element's `id`, and otherwise falls back to a generated id (`packages/react/src/components/editable.tsx:44-58`). Ids are page-local (`CONTEXT.md:7`); the server validates URL params as 1–255 character identifiers (`packages/server/src/placeholders.ts:3`; `schemas.ts:26-37`). The server API is keyed by `pageId`, but no Raurus client component or hook currently knows or supplies a `pageId`.

### Examples: backend mounted, UI not wired, Edit mode unconditionally on

- Both examples mount the `@raurus/server` fetch handler in a framework catch-all route (`examples/vinext/app/api/raurus/[...path]/route.ts:1-15`; `examples/tanstack-start/src/routes/api/raurus/$.ts:7-15`) and construct the local server (`examples/vinext/lib/raurus-server.ts:16-31`; `examples/tanstack-start/src/lib/raurus-server.ts:16-30`).
- Both examples pass `<RaurusProvider enableEdit>` unconditionally (`examples/vinext/app/layout.tsx:10`; `examples/tanstack-start/src/routes/__root.tsx:14`). Every visitor therefore receives Edit mode, including the Drawer and IdTooltip whenever an Editable field is selected; the examples are demos, not a secure owner flow.
- Example content is hard-coded with static Editable field ids and values (`examples/vinext/app/page.tsx:11-36`; `examples/tanstack-start/src/routes/index.tsx:12-37`). Neither example reads Placeholders from `GET /pages/{pageId}`, passes `initialPlaceholders`, or passes `onPlaceholderChange`/`resolveImage`.
- Both example docs state the UI is not wired to the API yet (`examples/vinext/AGENTS.md:12`; `examples/vinext/README.md:7`; the same text appears in `examples/tanstack-start/AGENTS.md` and `README.md`). Neither example package depends on an auth library.

### Gaps in one sentence each

1. No auth seam: every mutation route is open unless the integrator wraps `server.fetch`, and no operation-aware authorizer or CSRF/origin guard exists (`server.ts:212-245`; ADR `:202`).
2. No first-user claim path: there are no users, sessions, or setup state anywhere (`database/types.ts:23-33`).
3. No owner entry UI: Edit mode is controlled by an always-on example prop, with no owner-only entry control or session-aware default (`examples/vinext/app/layout.tsx:10`).
4. No data binding: Placeholder loading, saving, hydration event suppression, image upload orchestration, and save feedback are all left to an integrator who has no helper and an inert Drawer save button (`api.ts:49-53, 136-161`; `drawer.ts:137-146`; examples above).
5. No draft/published split: saving a Placeholder changes the one stored version immediately (`router.ts:124-150`; ADR `:203`), unlike the preview/draft workflows of comparable visual editors.

## 1. First-time user setup and first-user claim

The core requirement is the same in every self-hosted CMS: there must be exactly one way for the owner to become the first authenticated user, without exposing open signup or racing a public "create first user" route.

### Comparable tools (primary evidence)

| Tool | First-user setup mechanism | Evidence and useful lesson |
| --- | --- | --- |
| Directus | Bootstrap environment variables `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_TOKEN` set the first admin user created during project bootstrapping. `PUBLIC_URL` is separate configuration. | Directus General config, "First Admin User" table: <https://directus.io/docs/configuration/general>. Lesson: env seeding is operationally simple, but the password/token lives in deployment configuration and the bootstrap must be one-time. |
| WordPress | On install, an owner runs the install script (`/wp-admin/install.php`) and enters site title, username, password, and email; an Administrator account is created automatically on installation. Roles/capabilities are then managed in the admin. | WordPress "How to install WordPress" (Step 5): <https://developer.wordpress.org/advanced-administration/before-install/howto-install/>; "Roles and Capabilities": <https://wordpress.org/documentation/article/roles-and-capabilities/>. Lesson: a browser setup route is familiar, but WordPress expects the owner to reach it before any public visitor and an uninitialized public site is a race; hardening still recommends strong passwords and two-step authentication: <https://developer.wordpress.org/advanced-administration/security/hardening/>. |
| TinaCMS | Self-hosted mode installs an Auth Provider (recommended: Auth.js) with a user collection; the initial user is seeded from `content/users/index.json`, and the owner is prompted to change the password after first login so plaintext is not kept in the repository. TinaCloud is the hosted auth/content alternative. | TinaCMS self-hosted Auth Provider overview: <https://tina.io/docs/reference/self-hosted/auth-provider/overview>; Auth.js provider: <https://tina.io/docs/reference/self-hosted/auth-provider/authjs>; TinaCloud provider: <https://tina.io/docs/reference/self-hosted/auth-provider/tinacloud>. Lesson: a seed file or seed user must force credential rotation; hosted auth simplifies operations but adds a vendor service. |
| Decap CMS | Delegates auth to a backend: Netlify Identity plus Git Gateway (registration set to Open or Invite only; optional external providers), a Git host, or Decap Turbo hosted backend. Its local proxy explicitly has no authentication and binds localhost/local origins by default. | Decap "Choosing a Backend": <https://decapcms.org/docs/choosing-a-backend/>; "Decap Proxy": <https://decapcms.org/docs/decap-proxy/>. Lesson: an explicit local-only, no-auth dev mode is acceptable only when unreachable from the network; production invites/registration must be restricted. |
| Payload | Auth is a collection property (`auth: true`); Payload provides an auth-enabled `users` collection for Admin Panel access with login, logout, account creation, password reset, email verification, lockout, and session/JWT options. | Payload Authentication Overview: <https://payloadcms.com/docs/authentication/overview>; Authentication Operations: <https://payloadcms.com/docs/authentication/operations>; Admin Panel: <https://payloadcms.com/docs/admin/overview>. Lesson: account creation is a first-class auth operation but should be governed by collection access control rather than left open. |

### Options for Raurus

| Option | Mechanism | Pros | Cons | Fit |
| --- | --- | --- | --- | --- |
| **A. Environment-seeded credentials** | On first start with zero users, read `RAURUS_ADMIN_EMAIL` and `RAURUS_ADMIN_PASSWORD` (optional `RAURUS_ADMIN_TOKEN`) and create the owner; ignore afterwards. | Familiar self-hosted pattern (Directus); no browser setup route; works well in Docker/CI; one deployment variable block. | Plaintext password/token sits in environment or secret manager; must be removed/rotated after bootstrap; startup order and multi-instance concurrent boot can race; awkward on serverless where startup is per-instance and env changes need a redeploy. | Good as a fallback for container users, not the primary happy path. |
| **B. One-time setup token + CLI and/or locked setup route** | A CLI command creates the first owner directly in the auth store, or prints a single-use setup URL/token. The setup endpoint is enabled only while the user count is zero, requires the token (random, stored hashed or compared in constant time, short expiry), and returns 404/409 after the first user exists. | No open signup; no plaintext owner password in env; owner chooses their own password or passkey at claim time; works self-hosted and hosted; can be rate-limited and audited; token can be delivered via CLI output, deployment log, or secret env var. | Requires a CLI or a way to deliver a token to the owner (managed hosts need env/log fallback); adds setup-state storage and tests; still a one-time network endpoint, so token entropy, expiry, single-use, and HTTPS matter. | **Best default.** Matches WordPress's owner-entered setup but closes the public race with a token and zero-user lock. |
| **C. First-run setup route locked only until one user exists** | `/setup` is accessible when user count is zero; first visitor creates the owner. | Simplest owner UX, zero token distribution; WordPress-like. | Public race: whoever reaches `/setup` first becomes owner if the app is deployed before the owner visits; open briefly but precisely when unauthenticated; hard to prove safe for preview deployments and bots; needs same race protection. | **Reject alone.** Only acceptable behind a token (B), network restriction, or local-only dev mode (Decap Proxy precedent). |
| **D. Hosted account** | Owner signs up with a Raurus-hosted account (TinaCloud/TinaCloud Auth Provider, Decap Turbo, Sanity/Storyblok SaaS style) and the site delegates identity to it. | Zero self-hosted auth operations; team/SSO/MFA handled by vendor; easy onboarding for a hosted product. | Conflicts with Raurus's framework-agnostic, self-hosted-first architecture and fetch-first server; creates a vendor dependency and account lock-in; cookies across domains run into third-party cookie/Safari ITP constraints documented by Better Auth; requires Raurus to operate a service. | **Do not ship as the only path.** Optional future integration via an `authorize` seam can consume an external identity. |
| **E. OAuth bootstrap** | Owner signs in with Google/GitHub/etc.; the first allowed identity (allowlist/domain check) becomes owner; no password. | No password storage/reset to build; familiar login; can pair with phishing-resistant passkeys/SSO; provider handles MFA and recovery. | Requires registering an OAuth client and secrets with each provider; external network and redirect URLs; account recovery depends on provider; an allowlist/domain rule is still needed to prevent any provider user from claiming ownership; can be unavailable in air-gapped/private deployments. Better Auth documents `user.validateUserInfo` for rejecting identities at creation/sign-in (for example, allowing only an email domain). | **Optional, not default.** Good as an added provider once the site already owns an OAuth app; not a zero-config first-run story. |

### Recommendation for setup

Ship a **one-time claim token with zero-user lock** as the default first-user path, owned by a new optional `@raurus/auth` package (or an app-level recipe using it), not by `@raurus/server` core:

1. The auth store has an atomic invariant: owner creation succeeds only if no user exists. A database unique constraint or transaction must enforce this; a read-then-write check is not enough under concurrent instances.
2. A CLI command (working name `raurus-auth setup` or an exported helper run from the integrator's script) creates the first owner by prompting for email plus password/passkey, or issues a setup token and URL. If a browser route is used, it must:
   - exist only while the user count is zero;
   - require a token with at least 256 bits of entropy, generated by the CLI or `RAURUS_SETUP_TOKEN`, compared in constant time, single-use, and short-lived (minutes, not days);
   - rate-limit failed attempts and never leak whether a near-match token was close;
   - be served over HTTPS and reject cross-site requests using the same Origin/Fetch Metadata checks as login;
   - become permanently unavailable (404 or 409) once the first user exists, including after logout.
3. The owner chooses the credential at claim time. After claim, create the session and redirect to the site (or require one login if the setup route is separate). Encourage enrolling a passkey on first login; Better Auth's passkey plugin supports pre-auth registration with `requireSession: false`, a server-validated opaque `context`, `resolveUser`, and `createSession`, which fits a signed claim token if Raurus adopts Better Auth: <https://www.better-auth.com/docs/plugins/passkey>.
4. Support Directus-style environment bootstrap only as a documented fallback (`RAURUS_ADMIN_EMAIL` plus a secret token, or an explicit one-shot bootstrap flag), with the same zero-user lock and a warning to remove bootstrap secrets after claim. Do not seed a fixed password into a committed file; TinaCMS's seed-file flow requires a forced password change for exactly this reason.
5. Reject open registration: after the first user exists there is no Raurus user signup endpoint. Additional users, if needed, are invited by the owner through the auth layer, not through a public Raurus route. This matches Decap's invite-only recommendation and Better Auth's `emailAndPassword.disableSignUp` switch: <https://www.better-auth.com/docs/reference/options> and <https://www.better-auth.com/docs/authentication/email-password>.
6. Raurus should not ship hosted accounts. If a hosted integration is wanted later, it plugs into the same `authorize` seam described in §2.

## 2. Login and session architecture

### Current constraints

`@raurus/server` is a pure Web `Request` -> `Response` module that runs on Node, Bun, Deno, and Workers without Node built-ins in core (`docs/adr/0002-fetch-first-backend-server.md:20-35`; `packages/server/AGENTS.md:33`). It has no user database schema and no framework middleware. A login design must preserve this: one fetch handler, thin framework route files, and no forced auth vendor in core.

The server has two content visibility facts that shape authorization:

- Reading `GET /pages/{pageId}` and `GET /assets/{assetId}` currently returns the published/live content and files to anyone (`router.ts:97-122`, `:303-360`). There is no draft version.
- All mutations are open unless protected: `PUT`/`DELETE` Placeholder and asset create/complete/delete (`router.ts:124-173`, `:175-301`, `:362-389`). Local upload PUTs are capability URLs signed with HMAC and expiry (`server.ts:208-223`).

### Login architecture options

| Option | How login and sessions work | Pros | Cons | Fit |
| --- | --- | --- | --- | --- |
| **A. Hosted auth service** (Auth0, Clerk, etc.) | App redirects to vendor, vendor returns session/JWT; Raurus APIs validate token or cookie. | Managed login, MFA, recovery, social providers, passkeys; little security code. | Vendor lock-in and per-user cost; session cookie may be third-party or needs a same-origin proxy (Better Auth documents Safari ITP blocking third-party cookies and recommends a reverse proxy or shared parent domain: <https://www.better-auth.com/docs/concepts/cookies>); Raurus cannot assume network availability; still needs Raurus-side authorization of writes. | Works through the `authorize` hook, but not a default. |
| **B. App-owned auth inside `@raurus/server` core** (built-in users/sessions/passwords) | Raurus ships login/logout/signup endpoints, user table, password hashing, cookie signing, CSRF, reset, etc. | One package, zero external dependency, consistent UX. | Duplicates a solved, security-sensitive auth stack; forces a user store, migrations, email delivery, rate limits, MFA/passkeys into a fetch-first content server whose repository seam currently has only Placeholders/assets; makes the core larger and less framework-agnostic; security liability for maintainers; conflicts with sites that already have auth. | **Reject for core.** Better Auth/OWASP guidance covers scrypt/Argon2 password hashing, session revocation, CSRF, and rate limiting; Raurus should not reimplement these in a content handler. |
| **C. Delegate to site-owned auth through an `authorize` seam** | Site owns login UI and session (existing middleware/Auth.js/Better Auth/SSO). Raurus server asks an injected `authorize` callback whether this request may perform this operation. | Keeps `createRaurusServer` fetch-first and stateless; no auth dependency in core; integrates with any existing site auth; one explicit security boundary; matches ADR's "future optional operation-aware authorizer can live behind the same seam" (`docs/adr/0002-fetch-first-backend-server.md:202`). | Integrator must configure the seam and protect login/CSRF; Raurus must define operation names and error responses; default-open behavior must be resolved; doesn't by itself give the owner a login page. | **Recommended core seam.** |
| **D. Optional `@raurus/auth` package wrapping Better Auth** | App installs `@raurus/auth` (peer dependency on Better Auth), configures a small `createRaurusAuth` helper, mounts `/api/auth/*`, and passes the exported `authorize` adapter to `createRaurusServer`. | Turnkey secure defaults from a maintained auth library (email/password, passkeys, magic links, social, sessions, rate limiting); Raurus ships first-user claim and a ready `authorize` adapter; core stays dependency-free; framework-agnostic because Better Auth uses Web `Request`/`Response` and pluggable DB adapters; optional choice. | Another package and dependency; Better Auth needs a database and tables; auth routes are separate from the Raurus catch-all; must keep origin/CSRF protection on `/api/raurus/*` (Better Auth protects its own handler, not Raurus procedures; the security page explicitly warns that direct `auth.api` calls skip CSRF checks, and custom routes must validate Origin: <https://www.better-auth.com/docs/reference/security>); schema/migration ownership. | **Recommended optional companion**, not a core dependency. |
| **E. Signed cookie session built into `@raurus/server` directly** | Raurus sets a signed stateless session cookie at login and verifies it in `fetch`. | No database lookups; simple for a single owner; works on edge. | Still needs user/password storage, secret rotation, logout/revocation semantics, CSRF, timing-safe verification, and prevents immediate revocation unless using a session table; recreates auth primitives without the ecosystem; couples content server to a specific cookie format. | **Reject as core.** If a session cookie is needed, let the site auth layer (or optional auth package) issue it. |

### Session, cookie, and CSRF requirements (site auth layer)

Whether the site uses Better Auth, Auth.js, or custom auth, the Raurus integration guide should require:

- **Cookie transport for browser sessions**: session cookies must be `HttpOnly`, `Secure` on HTTPS, host-only or the narrowest domain needed, and `SameSite=Lax` (or `Strict` where usability allows), with a `__Host-` prefix where compatible (prefix requires `Secure`, no `Domain`, `Path=/`). MDN documents these attributes and prefixes: <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie>. OWASP recommends `Secure`, `HttpOnly`, `SameSite`, renewing the session identifier after privilege changes, idle/absolute timeouts, and a logout button that invalidates the session: <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>.
- **Same-origin deployment**: serve the auth handler, Raurus API, and site under the same origin, or reverse-proxy the auth API onto the site origin. Better Auth's cookie guide documents Safari ITP blocking third-party cookies and recommends a reverse proxy or shared parent domain: <https://www.better-auth.com/docs/concepts/cookies>.
- **Better Auth defaults to lean on**: session table with 7-day default `expiresIn`, 1-day `updateAge`, revocation APIs, and cookie-cache caveat that revoked sessions may remain active until cache expires: <https://www.better-auth.com/docs/concepts/session-management>. Cookies are `httpOnly` and `secure` in production; Better Auth validates Origin against `trustedOrigins`, uses Fetch Metadata for first-login CSRF, requires non-simple requests for JSON, forbids GET mutations, and rate-limits routes: <https://www.better-auth.com/docs/reference/security> and <https://www.better-auth.com/docs/reference/options>. Configure `baseURL` and `secret` explicitly (Better Auth warns that request-inferred `baseURL` is not recommended and a fallback secret must not reach production).
- **Raurus endpoints need their own CSRF checks**: Better Auth's `auth.handler` covers `/api/auth/*`, not `/api/raurus/*`. Cookie-authenticated `PUT`/`DELETE`/`POST` requests to Raurus must reject cross-site requests. At minimum: reject non-`application/json` state-changing requests (JSON plus custom headers are not simple CORS requests), validate `Origin` against a configured allowlist/same origin, and reject `Sec-Fetch-Site: cross-site` where available; use `SameSite` as defense in depth, not the sole defense. OWASP and MDN both warn that `SameSite` alone is not a complete CSRF defense: <https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html>, <https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/CSRF>.
- **No state-changing GET**: do not let a GET link set a session or edit-mode cookie without a server-validated token; OWASP says not to use GET for state changes, and Better Auth calls out OAuth callbacks as the exceptional case with nonce/state checks.
- **Logout**: a `POST` initiated from owner chrome (toolbar/menu), origin/CSRF protected, calls the auth layer's sign-out (`POST /sign-out` in Better Auth; `authClient.signOut()`: <https://www.better-auth.com/docs/authentication/email-password>), clears the session server-side when sessions are stateful, expires the cookie, and clears Raurus Edit mode in the page. Exiting Edit mode is not logout.
- **Login methods** (all via the site auth layer, not Raurus core):
  - Password: Better Auth's email/password with `emailAndPassword.enabled: true`, `disableSignUp: true`, default 8-character minimum (max 128), scrypt password hashing by default, and rate limiting. Warning: if `disableSignUp` is set without an existing owner, no one can log in; first-user claim must create the owner through a privileged server/CLI path, not the public sign-up endpoint.
  - Passkey: Better Auth's passkey plugin uses WebAuthn/FIDO2 via SimpleWebAuthn; registration requires an authenticated session by default or can be configured with `requireSession: false` plus a server-validated claim token for passkey-first onboarding (<https://www.better-auth.com/docs/plugins/passkey>). Good as the preferred credential after claim; do not make browser support a hard prerequisite for first setup.
  - Magic link: Better Auth's magic-link plugin has 300-second default expiry, single-use token consumption, rate limiting, and `disableSignUp`; it needs working email delivery (<https://www.better-auth.com/docs/plugins/magic-link>). Useful optional recovery/login method, but self-hosted sites may have no mail provider, so password/passkey should work without it.
  - OAuth: Better Auth social providers require client IDs/secrets and redirect URIs; use `user.validateUserInfo` to restrict identities (for example, the owner's domain) if used (<https://www.better-auth.com/docs/concepts/oauth>). Keep optional.

### Recommended `authorize` seam shape for `@raurus/server`

Add one explicit, operation-aware hook to `RaurusServerOptions` rather than importing auth code into core. It must be invoked before any mutation can be executed and before the local upload capability is checked (signed upload PUTs still verify signature/expiry/maxBytes; the hook gates the declaration and completion routes; rejecting unauthenticated local PUTs is also possible if the site wants that stricter behavior).

Illustrative shape (not implementation code):

```ts
type RaurusOperation =
    | "page:read"
    | "placeholder:write"
    | "placeholder:delete"
    | "asset:create"
    | "asset:complete"
    | "asset:read"
    | "asset:delete"
    | "docs:read";

interface AuthorizeInput {
    request: Request;
    operation: RaurusOperation;
    pageId?: string;
    placeholderId?: string;
    assetId?: string;
}

type AuthorizeResult =
    | { allowed: true; principal?: unknown }
    | { allowed: false; status?: 401 | 403 };

// RaurusServerOptions gains: authorize?: (input: AuthorizeInput) => AuthorizeResult | Promise<AuthorizeResult>;
```

- Default behavior should be fail-closed for mutations: if `authorize` is absent, mutations are denied unless an explicit development/public-access option is set. The existing examples must be updated alongside that decision; leaving an auth seam opt-in and default-open keeps the current insecure-by-default state that the ADR already flags (`docs/adr/0002-fetch-first-backend-server.md:202`). This is a breaking policy choice for `0.0.0` pre-release and should be decided explicitly; see open questions.
- The server maps `allowed: false` to consistent JSON errors (`401` with `UNAUTHORIZED` and a `WWW-Authenticate` hint, `403` with `FORBIDDEN`) and adds those codes to the error schema/OpenAPI docs. It must not leak whether a page/Placeholder exists on an unauthorized request.
- `GET /pages/{pageId}` and `GET /assets/{assetId}` can be allowed to anonymous visitors when the site's content is public, or required to be authenticated if the owner wants private content. The integrator chooses per site; a single-owner public site normally allows page/asset reads publicly and protects all other operations. Docs/spec should be disabled in production (`docs: false`) or gated by `docs:read`.
- CSRF is separate from authentication: the server should enforce an unsafe-method guard on JSON API routes (same-origin `Origin` validation, JSON `Content-Type` check, and `Sec-Fetch-Site` rejection) with an explicit `trustedOrigins` option for split-origin setups. This protects any cookie-based `authorize` implementation even when the site's auth middleware only covers its own routes. The optional `@raurus/auth` package can reuse the same origin configuration as Better Auth's `trustedOrigins`.
- `@raurus/auth` (optional package, peer-depending on Better Auth) would provide:
  - a `createRaurusAuth` configuration factory with secure defaults (`baseURL`, `secret`, `trustedOrigins`, session cookie attributes, `emailAndPassword.disableSignUp`, optional passkey/magic-link/social providers);
  - first-user claim helpers/CLI as described in §1;
  - `createRaurusAuthorize(auth)` returning an `authorize` callback that resolves the Better Auth session for protected operations and returns a `principal`;
  - framework-agnostic auth handler mounting; the app still mounts the Better Auth handler at its route (`app/api/auth/[...all]/route.ts` or equivalent) and supplies its login UI, or uses a minimal reference login page shipped in the package/docs.
- The recommended split is:
  - `@raurus/server`: operation-aware `authorize` seam, Origin/Fetch Metadata guard, docs gating, consistent 401/403/404 behavior; no user/session storage, no Better Auth dependency.
  - `@raurus/auth` (new, optional): Better Auth adapter, first-user claim CLI/setup route, secure config defaults; no content logic.
  - Site/app: login/logout routes and UI; session cookie owned by the chosen auth layer; existing site auth can bypass `@raurus/auth` by implementing `authorize` directly.

## 3. Edit mode entry, exit, and the owner editing journey

### How Edit mode currently works

- Edit mode is a Provider-level mode. The Provider's `enable-edit` attribute (React `enableEdit` prop) controls it when present; removing the attribute turns it off. `setEditMode(value)` only toggles when that option is absent (`packages/core/src/ui/raurus/api.ts:57-63, 165-174`; `CONTEXT.md:15`; `packages/core/src/ui/raurus/index.ts:20-43`).
- Editable fields only react to clicks when `editMode` is true (`api.ts:219-223`). The Editable field exposes `data-raurus-id`, `data-raurus-edit-mode`, `data-raurus-selected`, `data-raurus-editing`, and `contenteditable` only while Editing (`slots/editable.ts:26-43`). Selection happens on the first click; Editing on a second click while selected; blur or outside press stops Editing/deselects (`api.ts:92-125, 219-237`; `slots/editable.ts:45-56`; `slots/root.ts:8-23`; `CONTEXT.md:17-19`).
- IdTooltip and Drawer are hidden unless Edit mode is on (`slots/id-tooltip.ts:6-19`; `slots/drawer.ts:80-86`). The Drawer shows a form derived from the selected Placeholder's data type, with Mirror editing through the Placeholder store (`drawer.ts:257-291, 361-493`; `CONTEXT.md:23-25`).
- The current examples set `enableEdit` unconditionally, so visitors see all of this on a live page (`examples/vinext/app/layout.tsx:10`; `examples/tanstack-start/src/routes/__root.tsx:14`). That is a demo shortcut and must not be copied into a production integration.

### Comparable visual editors and their entry patterns (primary evidence)

| Product | Preview/Edit entry pattern | Relevant security/UX facts |
| --- | --- | --- |
| Sanity Visual Editing / Presentation Tool | Studio opens the frontend in an iframe; Presentation Tool calls a configured `previewMode.enable` endpoint (e.g. `/api/draft-mode/enable`) when the preview opens; editors can exit by visiting `disable`. | `previewMode` enable is called automatically; disable is optional and the docs note it is not yet implemented as an automatic call: <https://www.sanity.io/docs/visual-editing/configuring-the-presentation-tool>. Preview authentication uses `@sanity/preview-url-secret`: the server validates a token, then sets a cookie/session flag and serves draft content; `allowOrigins` restricts iframe/postMessage origins: <https://www.sanity.io/docs/visual-editing/visual-editing-architecture>. Lesson: enabling preview is an explicit server-validated capability, not a URL flag trusted on its own; origin validation is enforced. |
| Storyblok Visual Editor | Editor loads the site in an iframe via a Preview URL; preview requests use `version=draft` and `_storyblok_tk[...]` query params containing space ID, timestamp, and a validation token; server recomputes the token from the preview access token and checks the timestamp is under one hour old. | Docs explicitly warn to run validation on the server and keep the preview access token out of client bundles; CSP `frame-ancestors` is required for embedding: <https://www.storyblok.com/docs/concepts/visual-editor>. Lesson: draft/preview tokens are server-validated and time-limited; URL parameters alone are not a security boundary. |
| TinaCMS Visual Editing | TinaCMS uses `useTina` to keep the page and editor in sync; a separate hook/manual API can enter or exit edit mode (`useEditState`) and docs require a `/page` route for the edit state. Self-hosted auth uses Auth.js user collection; login redirects to the admin login page. | <https://tina.io/docs/contextual-editing/overview>, <https://tina.io/docs/extending-tina/edit-state>, <https://tina.io/docs/reference/self-hosted/auth-provider/authjs>. Lesson: edit mode is an explicit UI state backed by authenticated admin session, and the admin surface is separate from public pages. |
| Decap CMS | Editor UI lives at `/admin` (a separate admin page). In local development, `npx decap-server` runs a proxy with no auth and localhost-only defaults. | <https://decapcms.org/docs/decap-proxy/>, <https://decapcms.org/docs/choosing-a-backend/>. Lesson: separating editor UI from public pages avoids leaking editor chrome, but Raurus edits the live page, so it needs an owner-gated overlay instead of a separate `/admin` route. |
| WordPress | Owner logs in to `/wp-login.php`; after login the site shows an admin toolbar/menu for authenticated administrators. Administrator capability gates visible admin actions. | <https://developer.wordpress.org/advanced-administration/before-install/howto-install/> and <https://wordpress.org/documentation/article/roles-and-capabilities/>. Lesson: owner-only chrome is rendered only for an authenticated user with the right capability; visitors never see it. |

### Edit mode entry options

| Option | UX | Security and flash behavior | Verdict |
| --- | --- | --- | --- |
| **A. Owner-only toolbar/button** | A small toolbar (or owner bar) appears on the live page only for an authenticated owner, with `Edit page` / `Exit edit mode`, save status, and `Log out`. Clicking flips Edit mode. | Requires a server-confirmed session before showing the toolbar. Visitor markup contains no edit controls if the toolbar is rendered from server session state (or client-rendered after a session check, with the toolbar absent initially). Explicit user action; discoverable; works for non-technical owners. | **Primary entry/exit control.** |
| **B. Deep link (`?edit=1`, `/edit/...`, or hash)** | Owner opens a bookmark/link from email or admin; the page opens with Edit mode requested. | A URL parameter must not grant Edit mode by itself. It is only an intent: the server or client checks the owner's session, then enables Edit mode; unauthorized visitors get the normal page. If a deep link sets persistent server-side state (cookie/session flag), use POST/redirect or a server-validated token, not a bare GET; strip the parameter with `history.replaceState` after entering so it is not shared in copied URLs/referrers. | **Secondary convenience**, only for authenticated owners; never an auth mechanism. |
| **C. Keyboard shortcut** | Power users press a chord (e.g. `Cmd/Ctrl+Shift+E`) to toggle. | Must require an authenticated owner session and must not fire while typing in inputs, textareas, or Editable fields in Editing. Not discoverable; risk of accidental toggle; should document the shortcut in the toolbar's accessible label. | **Optional power-user add-on**, not the only entry. |
| **D. Always-on Edit mode (current examples)** | Provider `enableEdit` is always true. | Every visitor sees Drawer/IdTooltip affordances and Editable fields are clickable into Editing; only server-side write rejection prevents data loss, not UI exposure. Also causes initial DOM-capture upserts (`editable.ts:64-76`). | **Reject for production; fix examples.** |
| **E. Separate `/admin` or external studio** | Owner goes to a separate admin surface, like Decap `/admin` or TinaCMS studio, and edits there. | Clean separation and no public-page chrome; but Raurus is designed to edit the live page through Editable fields and Drawer; a separate editor would duplicate routing/page context and not use the live layout. | **Not recommended for v1**; the toolbar on the live page is closer to Raurus's model and avoids a second content UI. |

### Edit mode entry/exit recommendation

1. **Toolbar is the primary owner entry and exit.** Ship an optional, headless owner toolbar component (in `@raurus/react`, and a matching custom element or recipe for `@raurus/core`) with props such as `canEdit`, `editMode`, `onEditModeChange`, `saveState`, `onSave`, `onExit`, and a logout slot. It must not know how to authenticate; it only renders controls when `canEdit` is true. Integrators wire `canEdit` from the server session.
2. **Session check precedes enabling**:
   - With server-rendered frameworks, resolve the session on the server in the page loader and pass `canEdit={session?.isOwner === true}`. Do not render the toolbar, `enable-edit`, or initial `editMode=true` for a visitor.
   - With client-only rendering or static pages, start with `canEdit=false`, `editMode=false`, and no edit chrome; after the session request resolves, reveal the owner toolbar/false-to-true only for the owner. A brief absence of the toolbar is acceptable; a flash of edit affordances for visitors is not. Never use `localStorage` or a URL parameter as the source of truth for `canEdit`; derive it from the server session.
   - The Drawer and IdTooltip are already hidden unless Edit mode is on (`slots/drawer.ts:80-86`; `slots/id-tooltip.ts:6-19`), so defaulting `editMode=false` prevents visual affordance flashes. Their DOM/React mounts still exist inside the Provider (`provider.tsx:97-119`); do not put secrets in hidden UI and do not treat hidden UI as authorization.
3. **Use one clear controlled/uncontrolled convention and document the current API trap**:
   - In React, convert `editable` `editMode` into React state and pass `enableEdit={canEdit && editMode}` (controlled); changing the prop toggles Edit mode through the primitive's `sync` (`packages/core/src/ui/raurus/index.ts:37-40`). Do not also call `setEditMode`; it returns `false` when `enableEdit` is defined (`api.ts:165-168`).
   - For custom elements, either add/remove the `enable-edit` attribute or omit it and call `setEditMode`; the two must not be mixed. The toolbar recipe should pick one convention and show it.
   - Current API naming makes this easy to get wrong because `enableEdit={false}` still counts as controlled and disables `setEditMode`. A future core improvement could add an explicit `editMode`/`defaultEditMode` or document `enableEdit` as "controlled when present"; until then, the docs must state it plainly.
4. **Deep links are intent, not authorization**: support something like `?edit=1` by checking the owner session on the server and setting initial `editMode` (or passing an `editIntent` to the client) only when authorized; after entering, remove the query param. Prefer a plain UI parameter because Raurus content has only one public version; do not copy Sanity/Storyblok preview tokens unless Raurus later adds draft content. If a deep link calls an endpoint that changes server state, require `POST` plus CSRF/origin checks and a server-validated token.
5. **Exit**: clicking `Exit edit mode` sets `editMode=false`, calls `stopEditing`/`deselect` as appropriate, flushes or warns about unsaved Placeholder changes, and leaves the authenticated session intact for further browsing. Exiting Edit mode is not logout; logout is a separate protected action in the toolbar that calls the auth layer and returns to the login page. Reloading after exit should return to viewer mode unless an authenticated deep link requests Edit mode again.
6. **Server-side authorization is the real security boundary**: even if a visitor toggles Edit mode in DevTools or calls `setEditMode(true)`, every Placeholder write and asset mutation must be rejected by `authorize` unless the request carries an owner session. Client-side Edit mode is only UI state. Do not expose `enable-edit` as a security feature.
7. **Keyboard shortcut**: implement only in the optional toolbar component as an authenticated-owner affordance; ignore key events when the target is an input, textarea, select, or an Editable field in Editing; document it and ensure it does not conflict with browser/OS shortcuts.

### Loading Placeholders and persisting edits/uploads

#### Loading initial Placeholders

- The server endpoint is `GET {path}/pages/{pageId}` returning `{ pageId, placeholders: PlaceholderData[] }` (`router.ts:97-122`; `schemas.ts:87-93`). The Provider expects `initialPlaceholders?: Map<string, Data>` (`packages/core/src/ui/raurus/types.ts:19-21`; `api.ts:49-53`). Convert the server array to `new Map(placeholders.map((p) => [p.placeholder_id, p]))`.
- `initialPlaceholders` is read once when `createRaurusApi` runs (`api.ts:49-53`); later prop changes do not reseed the Placeholder store. Therefore the recommended path is to **fetch Placeholders before the Provider mounts**:
  - server-side framework loader or server component: fetch `GET /pages/{pageId}` server-side and pass the `Map` into `RaurusProvider`; render page content and provider with the loaded data; or
  - client-side: gate rendering of the Provider (or show a loading state) until the page fetch resolves, then construct the Provider once with the fetched `Map`. A fallback that server-renders page content is fine, but do not render an Edit-mode Provider with stale empty data and then swap the prop, because the map will not update.
- If late hydration is needed, `useRaurus().upsertPlaceholder` exists (`api.ts:182-189`), but using it will invoke `onPlaceholderChange` and must be treated as loading, not a user save. A core `hydratePlaceholders` API that replaces the store without firing save callbacks would be cleaner; see recommendation below.
- Page and Placeholder ids are namespace keys. Decide a deterministic `pageId` per route (e.g. normalized pathname or explicit route id), pass it to both the fetch and the save calls, and keep Editable field ids stable and unique within the page. Server ids are 1–255 character strings (`placeholders.ts:3`); `pageId`/`placeholderId` are URL path segments (`schemas.ts:26-33`), so encode them with `encodeURIComponent` in client fetches.

#### Persisting Placeholder edits

- `onPlaceholderChange(data, details)` fires from `setPlaceholder` whenever a Placeholder changes (`api.ts:136-161`; `types.ts:34-37`), including:
  - initial DOM capture for an Editable field with no initial data (`editable.ts:64-76`, reason `"editable"`, no event);
  - direct DOM input while Editing (`editable.ts:78-84`, reason `"editable"`, `event` present);
  - Drawer form input (`drawer.ts:275-291`, `377-396`, `438-457`, reason `"drawer"`, no event);
  - explicit `upsertPlaceholder` calls (reason `"imperative"` or supplied reason).
- A direct callback that immediately PUTs **must not** run for initial capture or hydration. With the current API, an integrator can skip events where `details.reason === "editable"` and `details.event === undefined`, or compare against the initial snapshot, but Drawer edits also have no event, so this is brittle. **Core fix**: do not dispatch `onPlaceholderChange` for the initial bind capture (`editable.ts:66-76`) and/or add an explicit save contract. Recommend adding:
  - an `onSave` option/event invoked by the Drawer's `Save changes` button and an exposed `save()`/`requestSave()` API on the Provider, carrying the changed Placeholder ids/data; or
  - a `subscribePlaceholders`-based dirty set plus a documented `onCommit` callback that only fires for user-originated changes.
  - The inert Drawer footer button (`drawer.ts:137-146`, no click listener) is a visible dead end for owners and should either trigger `onSave` or be hidden/removed until wired.
- Recommended save behavior for the first integration: explicit save plus save-on-finish:
  - maintain a dirty Placeholder set from user edits; debounce or save on Drawer `Save changes`, on leaving Editing (`editingchange` to `null`), and before exiting Edit mode; or autosave with a short debounce and a visible `Saving... / Saved / Failed` status in the toolbar;
  - `PUT {path}/pages/{pageId}/placeholders/{placeholderId}` with the `Data` JSON body (`router.ts:124-150`; `schemas.ts:43-46, 95-98`). The body's `placeholder_id` must match the URL (`router.ts:142-146`); the response returns saved data on 200;
  - handle 401/403 by disabling Edit mode, preserving unsaved data if possible, and prompting login/reauth; handle 400 validation errors and 413 body-limit errors visibly; handle network failures with retry; do not silently drop edits;
  - know that writes are last-write-wins (`docs/adr/0002-fetch-first-backend-server.md:203`) and that the store is updated optimistically before any server outcome—there is no server error state in core today. A future `save` result/rollback contract or a binding hook in `@raurus/react` should own status/retry.
- Because the stored content is immediately live (no draft version), saving a Placeholder changes what visitors see on the next page load. The owner UI should make this explicit (save status and a "changes go live" note or a future draft/publish feature).

#### Image uploads through `resolveImage`

- The Drawer's image form calls `resolveImage(file)` and upserts `{ placeholder_id, type: "image", url }` when it resolves (`drawer.ts:419-493`). The default resolver returns a data URL (`api.ts:211-218`), which is suitable only for demos: data URLs are not asset records, inflate Placeholder JSON toward the 1 MiB JSON body limit (`server.ts:15`), and would be stored verbatim by `savePlaceholder`. Production integrations must pass `resolveImage`.
- Recommended `resolveImage` implementation uses the existing presigned upload API:
  1. Pre-validate `file.type` against the server allowlist (defaults: `image/png`, `image/jpeg`, `image/webp`, `image/gif`, `image/avif`, `server.ts:20-26`) and `file.size` against `upload.maxBytes` (default 10 MiB, `server.ts:16`, `:28-34`), to fail fast with a clear message before hitting the API.
  2. `POST {path}/assets` with `{ filename: file.name, contentType: file.type, size: file.size, pageId, placeholderId }` (`router.ts:175-245`; `schemas.ts:64-75`). The response is `{ asset, upload }`, where `upload` has `method: "PUT"`, `url`, `headers`, `expiresAt` (`router.ts:238-244`; `schemas.ts:19-24`). This request must carry the owner session and be authorized as `asset:create`.
  3. `fetch(upload.url, { method: upload.method, headers: upload.headers, body: file })` directly to storage. For local storage this is same-origin under `{path}/uploads` and handled by `createRaurusServer.fetch` before the JSON handler (`server.ts:214-223`; ADR `:73`). For S3/R2, bucket CORS must allow the site origin, `PUT`, and `Content-Type` (ADR `:73`).
  4. `POST {path}/assets/{assetId}/complete`, authorized as `asset:complete`; this verifies the object with `headObject`, rejects oversized objects, and returns `asset.url` (`router.ts:247-301`). Return `asset.url` from `resolveImage` so the image Placeholder stores the stable API URL or public storage/CDN URL (`router.ts:290-296`; ADR `:75`).
  5. If upload or completion fails, surface the error to the Drawer/owner, optionally `DELETE /assets/{assetId}` to clean up, and never resolve a Placeholder to a temporary or data URL. Note pending assets are not garbage-collected (`docs/adr/0002-fetch-first-backend-server.md:204`), and replacing/removing an image Placeholder does not delete the old asset; a cleanup policy is future work.
- Asset GET is currently unauthenticated (`router.ts:303-360`) and immutable-cached by asset id (`router.ts:347`). Public site images fit that; if content becomes private/draft, asset reads and cache behavior must be reconsidered (see open questions).

## 4. End-to-end owner journey and integration DX

### Recommended owner journey

1. **Deploy/setup**: Integrator deploys the site with Raurus server, optional `@raurus/auth` (Better Auth) or their own auth middleware, and storage/database adapters. Owner runs the setup CLI or opens the tokenized `/setup` link while no user exists.
2. **Claim first user**: Owner enters email and password (or enrolls a passkey), claim token is consumed once, owner account is created; setup route/CLI claim is permanently closed. Owner chooses a passkey on first login if available.
3. **Log in**: Owner signs in at `/login` (site-owned page using `@raurus/auth` or existing site auth); an `HttpOnly`, `Secure`, `SameSite` session cookie is set; a `302`/client navigation returns the owner to the page they wanted (`next` URL restricted to same-origin relative paths).
4. **View page as visitor by default**: The page loads Placeholders from `GET /pages/{pageId}` (server loader or pre-render fetch), Provider receives the `Map` as `initialPlaceholders`, `editMode=false`. Visitors and the owner initially see the normal page; only an owner gets an `Edit page` toolbar rendered from the confirmed session.
5. **Enter Edit mode**: Owner clicks `Edit page` (or opens an authenticated deep link). Client confirms `canEdit` and sets Edit mode; Drawer and IdTooltip become available. The first click on an Editable field creates Selection; a second click enters Editing, making its bound element `contentEditable` and focusing it (`CONTEXT.md:17-19`; `slots/editable.ts:26-43`). The Drawer shows the form for the selected Placeholder and supports Mirror editing (`CONTEXT.md:23-25`).
6. **Edit text/link/image**:
   - Text/link: edit in place or in the Drawer; Placeholder store updates; dirty state is tracked; save calls `PUT` per changed Placeholder (or on `Save changes`/blur/exit). Server authorizes `placeholder:write` using the owner session.
   - Image: choose file; pre-validate type/size; `POST /assets` (authorized) -> signed PUT -> `POST /assets/{id}/complete` -> return `asset.url`; Placeholder store gets image URL; `PUT` persists it.
   - Save feedback appears in the toolbar; failures keep Edit mode open and show retry/relogin guidance.
7. **Exit Edit mode**: click `Exit edit mode`; flush pending saves or warn; clear Editing/Selection; toolbar returns to `Edit page` (and `Log out`). Exit does not log out; reload returns to viewer mode.
8. **Log out**: owner clicks `Log out`; `POST` sign-out invalidates session and clears cookie; next mutation returns 401; Edit mode is off.

### Minimal files and code an integrator would touch

| File (example name) | Responsibility | What Raurus ships vs integrator writes |
| --- | --- | --- |
| `lib/raurus-server.ts` | Construct storage/database, `createRaurusServer({ authorize, trustedOrigins, ... })`, export `fetch`. | Raurus ships `authorize`/origin guard + adapters; integrator supplies `authorize` (or `@raurus/auth` helper) and deployment config. |
| `app/api/raurus/[...path]/route.ts` (or framework equivalent) | Thin catch-all forwarding `GET`/`POST`/`PUT`/`DELETE` to `server.fetch`. | Already trivial in examples (`examples/vinext/app/api/raurus/[...path]/route.ts:1-15`); no auth logic here once `authorize` is in the server. |
| `lib/auth.ts` | Auth config: Better Auth instance, secure cookies, disabled public signup, passkey/magic-link options, DB adapter; export `auth`, `authClient`, and `createRaurusAuthorize`. | `@raurus/server` `createRaurusAuth`/`createRaurusAuthorize` ships defaults; integrator supplies DB/secret/baseURL/trusted origins and chooses methods. Existing site auth can still supply `authorize` directly. |
| `app/api/auth/[...all]/route.ts` | Mount `auth.handler(request)` for login/logout/session endpoints. | Built-in `/_raurus/{setup,login,forgot-password,reset-password,logout,session}` handling is composed inside `createRaurus` (ADR-0003). |
| `app/setup/page.tsx` or `scripts/setup.ts` / CLI | Collect first owner credentials + setup token; claim the first Owner once; disable after first user. | Shipped in `@raurus/server` (`/_raurus/setup` and `setupToken`); no separate `@raurus/auth` package (folded into `@raurus/server` 2026-12-20). |
| `app/login/page.tsx` | Email/password (+ passkey/magic link) login form; call auth client; redirect to validated same-origin `next`. | Built-in Admin surface renders login/recovery/Dashboard under `adminPath`; no public signup (ADR-0003). |
| `app/page.tsx` (page shell) | Fetch Placeholders and session in a loader/server component; render `<RaurusProvider initialPlaceholders={map}>` with owner entry via Launcher. | Raurus ships Provider, Editable field, snapshot loaders/providers; integrator wires route `pageId`, loader, callbacks, and login redirects. |
| `lib/raurus-page.ts` or `useRaurusPage` hook | Typed client helpers: `getPage(pageId)`, `savePlaceholder(pageId, data)`, `uploadImage(file, pageId, placeholderId)`, dirty/save status, 401 handling. | Now shipped framework-neutrally in `@raurus/client` (`createPageClient`, `createHttpPageStore`, `resolvePageTarget`), with React and Vue `useRaurusPage`/`RaurusPageProvider` bindings; examples can still use a small recipe. |
| `.env` / deployment config | `RAURUS_SETUP_TOKEN` (one-time), `BETTER_AUTH_SECRET`/auth secret, `BETTER_AUTH_URL`/`baseURL`, `trustedOrigins`, DB/storage env, `RAURUS_STORAGE_DIR`/`RAURUS_DATABASE_PATH` in local dev. | Raurus docs specify names/requirements; never commit real values. |

Illustrative server + page wiring (pseudocode only, to show the seam; not implementation):

```ts
// lib/raurus-server.ts — integrator wiring
const server = createRaurusServer({
    storage: createLocalStorage(),
    database: createLocalRepository(),
    // authorize is operation-aware; @raurus/auth supplies this adapter
    authorize: createRaurusAuthorize(auth, {
        ownerOnly: ["placeholder:write", "placeholder:delete", "asset:create", "asset:complete", "asset:delete"],
        publicRead: ["page:read", "asset:read"],
    }),
    trustedOrigins: ["https://example.com"],
    docs: false, // or protect with docs:read
});

// page server loader
const session = await getOwnerSession(request); // site auth
const placeholders = await fetchPage(server, pageId); // GET /pages/{pageId}
const initialPlaceholders = new Map(placeholders.map((p) => [p.placeholder_id, p]));

// page component (illustrative)
const [editMode, setEditMode] = useState(false);
const canEdit = session?.isOwner === true;
<RaurusProvider
    enableEdit={canEdit && editMode} // controlled; do not also call setEditMode
    initialPlaceholders={initialPlaceholders}
    onPlaceholderChange={onUserChange} // skip hydration/capture; save via PUT
    onSave={saveDirtyPlaceholders}    // hook/button integration proposed for core
    resolveImage={async (file) => uploadImageViaAssetsApi(file, pageId, selectedId)}
>
    {/* Editable fields with stable page-local ids */}
</RaurusProvider>
{canEdit && <RaurusToolbar canEdit editMode onEditModeChange={setEditMode} onLogout={logout} />}
```

The goal is that an integrator touches roughly the files above and one small page hook/recipe, not a hand-written auth system and not per-field fetch code. Raurus should own the server authorization seam, client save/load/upload binding, and the optional owner toolbar; the site owns identity and login presentation.

### Where the gaps should be fixed

| Gap | Belongs in | Recommendation |
| --- | --- | --- |
| No server authorization hook / unsafe-method CSRF guard / docs gating | `@raurus/server` | Add operation-aware `authorize`, `trustedOrigins` origin checks, 401/403 error mapping, and `docs:read` gating. Keep users/sessions out. Priority: P0. |
| No first-user claim, no login/logout/session defaults, no Better Auth integration | New optional `@raurus/auth` package (Better Auth peer dep), plus docs/examples | Ship secure config factory, first-user claim CLI/setup helper with zero-user lock and single-use token, `createRaurusAuthorize` adapter, optional passkey/magic-link; document running without it (existing site auth). Priority: P0/P1. |
| No data binding in `@raurus/react` and no load-before-Provider API | `@raurus/react` (headless `useRaurusPage`/binding hook), `@raurus/core` (loading/hydration/save primitives), examples | Add hydration/save semantics that do not fire on bind capture; expose dirty/save state; return upload URL from image resolver; ship a `useRaurusPage({ pageId, canEdit, fetch })` (or equivalent) and wire examples. Priority: P0. |
| Inert Drawer `Save changes` button and no save contract | `@raurus/core` (Provider options/events/API), `@raurus/react` wrapper | Wire the button to an `onSave`/`save` event or remove it; make explicit save work without breaking Mirror editing live updates. Priority: P0. |
| No owner edit entry UI / session-aware toolbar | `@raurus/react` optional `RaurusToolbar` + core equivalent or recipe; examples | Provide an accessible, headless owner toolbar with `Edit/Exit`, save state, logout slot; examples replace unconditional `<RaurusProvider enableEdit>`. Priority: P0/P1. |
| Always-on `enableEdit` and no API wiring in examples | `examples/vinext`, `examples/tanstack-start` | Wire `@raurus/auth` (or a simplified local auth example), load Placeholders, toolbar, save/upload, logout; update READMEs and AGENTS to match. Priority: P0. |
| Docs: no owner onboarding/login/edit guide, no security/deployment guide | `docs/`, package READMEs | Add an integration guide with the file list above, an owner guide (setup/login/edit/save/logout), a security checklist (cookies, CSRF, origins, `authorize` defaults, docs exposure), and a Better Auth recipe. Priority: P0. |
| Draft/publish, multi-user roles, conflicts, asset cleanup | Future server/data design, not a small fix | Document current limits (single live version, last-write-wins, pending assets) and decide before claiming production content workflows. Priority: P2/open question. |

## Recommendation

Adopt the following concrete direction:

1. **First user**: self-hosted one-time claim token + zero-user lock, delivered through a CLI or tokenized `/setup` route; owner enters credentials or enrolls a passkey; setup closes permanently after the first user. No open signup. Environment-seeded bootstrap only as a documented fallback; no Raurus-hosted account service.
2. **Login and sessions**: delegate identity to the site. Ship an optional `@raurus/auth` package built around Better Auth (email/password with signup disabled, optional passkey and magic link, secure session cookies, `trustedOrigins`, rate limiting), plus first-user claim helpers. Do not put user storage, password handling, or session cookies in `@raurus/server` core.
3. **Server boundary**: add `authorize({ request, operation, params })` to `RaurusServerOptions`, called before Placeholder/asset mutations and completion; support public read vs owner write; add a default unsafe-method Origin/Fetch Metadata guard with explicit trusted-origin configuration; gate docs/spec. Default to denying mutations when no authorizer/explicit public-access mode is configured so the shipped default is secure. Preserve the single fetch handler and Web-only core.
4. **Edit mode entry/exit**: render an owner-only toolbar from the server-confirmed session; start `editMode=false` for everyone; owner clicks `Edit page` (or an authenticated deep link treated as intent) to enter; exit returns to viewer mode without logout. Use controlled `enableEdit` in React (or `setEditMode`/attribute in custom-element integrations, never both). No flash of edit affordances for visitors; client Edit mode never substitutes for server authorization.
5. **Client DX**: preload Placeholders before Provider mount (`initialPlaceholders` Map), suppress initial-bind capture from save callbacks, add an explicit save contract (`onSave`/Drawer submit), and ship a headless `useRaurusPage` binding hook (or equivalent) that wires page fetch, save PUT, 401 handling, and the `POST /assets` -> signed PUT -> `/complete` upload flow. Replace the examples' unconditional `enableEdit` with the toolbar/session flow.
6. **Owner communication**: state that saved Placeholders are live immediately and last-write-wins in v1; show save status/failures; document pending-asset cleanup and future draft/publish as open work.

## Open questions

- **Default deny vs backward compatibility**: should `createRaurusServer` reject all mutations when `authorize` is absent? Default-deny is safer but breaks current demos and any existing anonymous local usage unless an explicit `dangerouslyAllowAnonymousWrites`/dev option is added. Which option name and migration path?
- **Where does `@raurus/auth` live and what does it own?** Separate package vs `@raurus/server/auth` subpath; which database adapter(s) and migration mechanism it manages; whether it reuses the app's existing DB or requires its own tables; how it behaves on Cloudflare Workers/D1 and other non-Node runtimes.
- **Setup delivery on managed hosts**: how does the owner obtain the one-time token when they cannot run a CLI (env var, deployment log, console output, email)? How is token rotation/expiry handled across restarts and multiple instances?
- **First-user data model and invariants**: single owner vs owner + editor roles; how the zero-user lock is enforced transactionally across SQL/Mongo/edge stores; what happens if the auth store is reset while content remains.
- **Login method default**: password only, password + optional passkey, or passwordless magic link first? Magic link needs email infrastructure; passkey needs browser/user support; recovery and account lockout need a plan.
- **CSRF/origin behavior behind proxies and split origins**: how to derive the site origin safely (configured `trustedOrigins` vs request URL vs `Host`/`X-Forwarded-*`), and whether to support an admin origin separate from the public site. Local upload PUTs and S3 bucket CORS must stay consistent with this.
- **`authorize` granularity and principal**: are operation names enough, or do integrators need row-level rules (per-page ownership, multiple sites)? Does `authorize` return a principal that procedures can see, and how are 401 vs 403 distinguished for public pages/assets?
- **Save semantics**: explicit Save vs debounce autosave; where dirty state lives; what happens to unsaved changes on logout, session expiry, navigation, or 401; should `onPlaceholderChange` cancellation remain the only rollback mechanism or does the Provider need save results/rollback? Should the Drawer's `Save changes` save only the selected Placeholder or all dirty Placeholders?
- **Edit mode state across reloads/tabs**: should Edit mode persist for an authenticated owner (sessionStorage/URL) or always reset on reload? How should the deep link be shaped and stripped? Should exiting Edit mode clear Selection/Editing in core? Should multiple tabs warn about last-write-wins?
- **Draft/publish and preview**: comparable tools (Storyblok `version=draft`, Sanity perspectives/draft mode) separate editing from published content. Is live editing acceptable for Raurus v1, or should Raurus add draft/published Placeholder versions and preview tokens? This affects owner expectations, asset privacy, and CSRF/preview auth design.
- **Dashboard vs live-page editing**: should Raurus ever ship a separate `/admin`/studio surface (Decap/Tina pattern), or is the owner toolbar on the live page the product direction? How does that interact with non-public pages and multi-page navigation?
- **Client helper placement**: resolved 2026-12-31 — the load/save/upload state machine lives in `@raurus/client` (`createPageClient`, `createHttpPageStore`, `resolvePageTarget`), with thin React and Vue bindings (`useRaurusPage`/`RaurusPageProvider`). Custom-element users can use the framework-neutral client with the DOM `connectBrowserRaurus` adapter or a server adapter of their own; a dedicated `<raurus-provider>` server binding remains roadmap work.
- **Hidden editor DOM/bundle**: the Provider always mounts the Drawer and IdTooltip components even when Edit mode is off (`provider.tsx:97-119`). Should the editor overlays be lazily loaded only for owners to reduce bundle size and further avoid shipping editor UI to visitors, and how does that interact with SSR/hydration?
- **Asset lifecycle**: replacement/deletion cleanup, pending asset garbage collection (`docs/adr/0002-fetch-first-backend-server.md:204`), and whether asset GET should be public indefinitely or scoped to published content.

## References

Repository (accessed 2026-12-17, commit `0cb6523`):

- `CONTEXT.md:7-25` — Raurus domain vocabulary.
- `docs/adr/0002-fetch-first-backend-server.md:20-35, 62-75, 202-204` — fetch-first server, upload flow and seams, deferred auth, last-write-wins, pending assets.
- `docs/research/local-development-adapters.md` — local storage/repository adapters and the signed local upload capability.
- `packages/server/AGENTS.md:21-35` — server behavior, routes, local adapters, "Auth is not built in".
- `packages/server/src/server.ts:14-59, 86-120, 140-245` — server options, upload options, fetch handler and local upload handling.
- `packages/server/src/router.ts:85-400` — page/Placeholder/asset procedures.
- `packages/server/src/database/types.ts:1-33` — `ContentRepository` and asset records (no users/sessions).
- `packages/server/src/schemas.ts:1-165` and `packages/server/src/placeholders.ts:1-68` — Valibot validation and Placeholder data types.
- `packages/core/src/ui/raurus/index.ts:20-43`, `packages/core/src/ui/raurus/api.ts:46-63, 92-161, 165-174, 211-237`, `packages/core/src/ui/raurus/types.ts:19-44, 46-82` — primitive options/state/API, in-memory Placeholder store, callback dispatch, Edit mode and image resolution.
- `packages/core/src/ui/raurus/slots/editable.ts:23-119`, `slots/drawer.ts:80-146, 257-291, 361-547`, `slots/id-tooltip.ts:6-19`, `slots/root.ts:5-24` — Editable field binding/capture, Drawer, IdTooltip, outside press behavior.
- `packages/react/src/components/provider.tsx:21-132` and `packages/react/src/components/editable.tsx:28-94` — React Provider wiring and Editable field id handling.
- `examples/vinext/app/layout.tsx:7-13`, `app/page.tsx:11-36`, `app/api/raurus/[...path]/route.ts:1-15`, `lib/raurus-server.ts:16-31`, `AGENTS.md:12`, `README.md:7` — unconditional `enableEdit`, static content, mounted backend, "UI does not call the API yet".
- `examples/tanstack-start/src/routes/__root.tsx:14`, `src/routes/index.tsx:12-37`, `src/routes/api/raurus/$.ts:7-15`, `src/lib/raurus-server.ts:16-30` — same pattern in the TanStack Start example. These paths are historical; the current examples are `examples/vinext`, `examples/tstart`, and `examples/tstart-cf`.

External primary sources (all accessed 2026-12-17):

- Directus, General configuration (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_TOKEN`): <https://directus.io/docs/configuration/general>
- WordPress, How to install WordPress (install script and Administrator account): <https://developer.wordpress.org/advanced-administration/before-install/howto-install/>
- WordPress, Roles and Capabilities: <https://wordpress.org/documentation/article/roles-and-capabilities/>
- WordPress, Hardening WordPress (passwords, two-step authentication): <https://developer.wordpress.org/advanced-administration/security/hardening/>
- TinaCMS, Self-hosted Auth Provider Overview: <https://tina.io/docs/reference/self-hosted/auth-provider/overview>
- TinaCMS, Default (Auth.js) Auth Provider (seed user and forced password update): <https://tina.io/docs/reference/self-hosted/auth-provider/authjs>
- TinaCMS, TinaCloud Auth Provider: <https://tina.io/docs/reference/self-hosted/auth-provider/tinacloud>
- TinaCMS, Visual Editing overview and `useEditState`: <https://tina.io/docs/contextual-editing/overview>, <https://tina.io/docs/extending-tina/edit-state>
- Decap CMS, Choosing a Backend (Netlify Identity, Git Gateway, invite-only registration, Decap Turbo): <https://decapcms.org/docs/choosing-a-backend/>
- Decap CMS, Decap Proxy (local, no auth, localhost/origin defaults): <https://decapcms.org/docs/decap-proxy/>
- Payload CMS, Authentication Overview: <https://payloadcms.com/docs/authentication/overview>
- Payload CMS, Authentication Operations: <https://payloadcms.com/docs/authentication/operations>
- Payload CMS, The Admin Panel (`admin.user` and built-in Users collection): <https://payloadcms.com/docs/admin/overview>
- Better Auth, Email & Password (sign-up/sign-in/sign-out, `disableSignUp`, password bounds): <https://www.better-auth.com/docs/authentication/email-password>
- Better Auth, Options reference (`baseURL`, `trustedOrigins`, `secret`, `emailAndPassword`, cookies): <https://www.better-auth.com/docs/reference/options>
- Better Auth, Session Management (7-day default, `updateAge`, revocation, cookie cache caveat): <https://www.better-auth.com/docs/concepts/session-management>
- Better Auth, Security (CSRF checks, trusted origins, Fetch Metadata, rate limiting, direct `auth.api` caveat): <https://www.better-auth.com/docs/reference/security>
- Better Auth, Cookies (cookie attributes, cross-subdomain warnings, Safari ITP): <https://www.better-auth.com/docs/concepts/cookies>
- Better Auth, Magic Link plugin: <https://www.better-auth.com/docs/plugins/magic-link>
- Better Auth, Passkey plugin (WebAuthn/FIDO2, pre-auth registration with claim context): <https://www.better-auth.com/docs/plugins/passkey>
- Better Auth, OAuth (social providers and `validateUserInfo`): <https://www.better-auth.com/docs/concepts/oauth>
- Sanity, Visual Editing architecture (preview authentication, draft mode, Comlink origin validation): <https://www.sanity.io/docs/visual-editing/visual-editing-architecture>
- Sanity, Configuring the Presentation Tool (`previewMode` enable/disable, `allowOrigins`): <https://www.sanity.io/docs/visual-editing/configuring-the-presentation-tool>
- Storyblok, Manage the Visual Editor (draft version, `_editable`, preview token validation and security): <https://www.storyblok.com/docs/concepts/visual-editor>
- OWASP, Session Management Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- OWASP, Cross-Site Request Forgery Prevention Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html>
- MDN, `Set-Cookie` header (`HttpOnly`, `Secure`, `SameSite`, cookie prefixes): <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie>
- MDN, Cross-site request forgery (CSRF) defenses: <https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/CSRF>
