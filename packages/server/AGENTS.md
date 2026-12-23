# @raurus/server

Fetch-first backend for Raurus placeholder content, asset uploads, and the optional Better Auth owner/admin surface. Shared workspace conventions in [AGENTS.md](../../AGENTS.md). Design: [ADR-0002](../../docs/adr/0002-fetch-first-backend-server.md) and [ADR-0003](../../docs/adr/0003-raurus-admin-surface.md). Environment variables: [`docs/environment.md`](../../docs/environment.md).

## Stack

- oRPC 2 beta (`@orpc/server`, `@orpc/openapi`, `@orpc/arktype`) with ArkType 3 schemas for request/response validation and OpenAPI JSON Schema generation.
- `@orpc/openapi/fetch` `OpenAPIHandler` + Scalar reference UI and OpenAPI JSON.
- Better Auth 1.7 with the built-in SQLite/Kysely adapter (accepts `node:sqlite` `DatabaseSync`, D1, or another Better Auth-supported database).
- Server-rendered React JSX admin pages (`react`/`react-dom` peer dependencies); no client bundle or external assets.

## Minimal API

```ts
import { createRaurus } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";

const repository = createLocalRepository();
export const raurus = createRaurus({
    content: repository,
    authDatabase: repository.database,
    storage: createLocalStorage(),
    baseURL: "http://localhost:3000",
    secret: process.env.BETTER_AUTH_SECRET!,
});
export const fetch = raurus.fetch;
```

`createRaurus({ content, authDatabase, storage, baseURL, secret, ... })` composes `createRaurusServer` and `createRaurusAuth` and returns `{ fetch, getPageSnapshot }`. `fetch(request)` dispatches content API requests (`path`, default `/_raurus/api`) to the server handler and admin requests (`adminPath`, default `/_raurus`) to the built-in admin handler. `getPageSnapshot(request, pageId)` normalizes the page id, authorizes `page:read`, reads the published snapshot, looks up the session, and returns `{ ok: true, snapshot: { pageId, placeholders, canEdit, hasUnpublishedDraft }, setCookies }` or `{ ok: false, error: { status, message } }`; for an owner (`canEdit: true`) it also compares stored Draft rows with the Published snapshot to compute `hasUnpublishedDraft`, while anonymous snapshots always report `false` without reading Draft rows. Session lookup failures default `canEdit: false`. `baseURL` accepts a string or `(request) => string` for per-request origins (Cloudflare Workers); dynamic origins cache one backend per origin. Low-level `createRaurusServer`, `createRaurusAuth`, `createRaurusAuthorize`, and `ensureAuthSchema` remain exported for custom composition.

## Layout

- `src/raurus.ts` — `createRaurus` composition, `Raurus`/`RaurusOptions`/`RaurusBaseURL`, `RaurusPageSnapshot*` types, and `getPageSnapshot`; dynamic base URLs lazily create one backend per origin.
- `src/page-id.ts` — `normalizePageId` (`decodeURI`, leading `/`, trailing slash removal), shared by the snapshot loader and framework adapters.
- `src/index.ts` — public entry; exports `createRaurus`, server/auth/authorizer helpers and types, placeholder types/cloning, repository/storage seams, and memory/SQL repository factories.
- `src/server.ts` — content server: oRPC `OpenAPIHandler`, body limit, Scalar/OpenAPI reference plugin, ArkType→JSON Schema converter, authorization/origin guards, and `fetch(Request): Promise<Response>`. Returns `{ path, fetch }`.
- `src/authorization.ts` — operation-aware `authorize` types, path/operation resolver, Origin/Fetch Metadata CSRF check, and default-deny mutation policy.
- `src/router.ts`, `src/schemas.ts`, `src/placeholders.ts` — oRPC procedures/upload lifecycle, ArkType request/response schemas, and placeholder data schemas.
- `src/auth/admin.ts` — `createRaurusAuth` builds Better Auth (signup disabled, session/cookie/rate-limit defaults, configurable admin path, lazy schema migration, password-reset sender) and serves setup/login/recovery/dashboard/session/logout HTML pages.
- `src/auth/authorize.ts` — `ensureAuthSchema` (memoized Better Auth migrations) and `createRaurusAuthorize(auth, { publicReads?, publicDocs? })`.
- `src/auth/html.tsx`, `src/auth/admin.css` — React JSX admin pages and stylesheet served at `GET {adminPath}/style.css`.
- `src/database/` — `ContentRepository` seam and adapters: `memory`, shared `sql` driver, `d1`, `turso`, `postgres`, `mongo`, Node-only `local` (`node:sqlite`, exposes `database` for sharing with auth).
- `src/storage/` — `ObjectStorage` seam, optional `UploadHandlingStorage` capability, `s3mini` adapter with `r2Storage`/`s3Storage` presets, Cloudflare R2 bucket binding adapter (`r2BucketStorage`), and Node-only `local` filesystem adapter.
- `src/**/*.test.ts` — handler, adapter, admin/auth, R2 binding, and `createRaurus` dispatch tests.

## Behavior

- `createRaurusServer({ path, storage, database, upload?, maxBodyBytes?, docs?, authorize?, allowAnonymousWrites?, trustedOrigins? })` returns `{ path, fetch(request): Promise<Response> }`, safe to detach and mount in any framework catch-all route. `path` defaults to `/_raurus/api` and prefixes generated asset URLs. `upload.path` (default `/uploads`) resolves the local direct-upload mount (`/_raurus/api/uploads`) passed to storage via `uploadPath`.
- Content routes: `GET {path}/pages/{pageId}` (published snapshot only; authored-only Pages return `placeholders: []`), `GET {path}/pages/{pageId}/draft` (draft rows, authorized `page:draft:read`), `PUT`/`DELETE {path}/pages/{pageId}/placeholders/{placeholderId}` (draft writes), `POST {path}/pages/{pageId}/publish` (validates draft image/link URLs and local ready assets, atomically replaces the per-page published snapshot when Draft differs, authorized `page:publish`), `POST {path}/assets`, `POST {path}/assets/{assetId}/complete`, `GET`/`DELETE {path}/assets/{assetId}`; docs at `{path}/docs` and `{path}/spec.json` by default. Request bodies default to 1 MiB; errors map through oRPC statuses to `{ error: { code, message, issues? } }`. Publish is a no-op when Draft equals Published (including both empty): it returns the existing snapshot without bumping revision (`published: false`), or `{ revision: 0, publishedAt: null, published: false }` when nothing was ever published, never creating an empty snapshot. A written revision returns `published: true`.
- Published snapshots live in repository `getPublishedPage`/`publishPage` (`publishPage` returns `{ pageId, placeholders, revision, publishedAt, published }` and compares Draft rows to the stored snapshot by id/content to no-op matches). SQL adapters lazily create `raurus_published_pages` + `raurus_meta`, bootstrap existing `raurus_placeholders` rows into published revision 1 once (marker `published_bootstrap_v1`), and list published-only pages in `listPages`. Memory and Mongo adapters mirror published snapshots and bootstrap. `parseData` and `savePlaceholder` validate URL schemes: images allow relative/`http(s)`/`data:image/*`, links allow relative/`http(s)`/`mailto:`/`tel:`, rejecting `javascript:`, `vbscript:`, `data:text/html`. Authored-only Pages stay invisible until an Owner saves content; server snapshot reads contain only Published placeholders (empty `[]` when none), and `getPageSnapshot` adds owner-only `hasUnpublishedDraft` (Draft vs Published comparison) without exposing Draft content. Publish clients validate the `published` boolean and `placeholders` array and must not report “Published” for malformed 200 responses.
- Upload flow: create pending asset + signed PUT URL, client uploads directly, `complete` verifies with `headObject`, rejects oversized objects, and resolves `url` from `storage.publicUrl` or the API proxy route. `UploadHandlingStorage` handlers (`local`, `r2BucketStorage`) are called before routing so signed PUTs bypass the JSON body limit; both use HMAC-signed relative URLs and need no bucket CORS rules.
- SQL adapters share one implementation and lazily create `raurus_placeholders` / `raurus_assets`; Mongo uses collections with a unique `(pageId, placeholderId)` index. Provider clients are structurally typed; no driver dependencies.
- Core server stays Web-API-only (`Request`, `Response`, `ReadableStream`, `crypto.randomUUID`); Node built-ins are confined to Node-only local subpaths and stay external in the neutral-platform package build (`deps.neverBundle`).
- `createRaurusAuth({ database, content?, path?, baseURL, secret, trustedOrigins?, setupToken?, sendResetPassword?, appName?, cookiePrefix?, publicReads?, publicDocs? })` returns `{ auth, fetch, authorize, ensureSchema, adminPath }`; `baseURL` and `secret` are required, no env variables are read. Routes under `path` (default `/_raurus`): redirects by setup/session state; `GET/POST /setup`, `/login`, `/forgot-password`, `/reset-password`; `GET /dashboard`, `/session`, `/style.css`; `POST /logout`. First-user setup uses a one-time claim with atomic zero-user invariant; browser password recovery uses Better Auth reset tokens and revokes sessions. Unsafe admin POSTs require same-origin/trusted Origin or Fetch Metadata. Dashboard shows page list + Placeholder overview from `content`.
- `createRaurusAuthorize` allows public `page:read`/`asset:read` by default, requires a session for draft/publish/placeholder/asset mutations and docs (unless `publicDocs`), and returns `{ allowed: false, status: 401 }` when unauthenticated.
- `RaurusAuth.getSession(request)` returns `{ authenticated, canEdit, headers }` from Better Auth's `getSession({ returnHeaders: true })`; the snapshot loader uses it for `canEdit` and forwards `set-cookie` values. Draft assets are public/unlisted-by-UUID once uploaded; public snapshots never reference draft assets because public reads only touch published snapshots.
- Unsafe content API requests are rejected 403 when cross-origin/cross-site using request origin, `trustedOrigins`, Origin, and Fetch Metadata; local signed upload PUTs bypass this guard. Without `authorize`, reads/docs are public and mutations denied unless `allowAnonymousWrites: true`.

## Standards

- Keep `createRaurusServer` auth-free; Better Auth integration lives in `src/auth/` inside this package and is composed by `createRaurus`. Keep the library runtime framework-agnostic (`Request`/`Response` only) and free of env-variable reads; adapters accept structural clients.
- Keep core entry free of `s3mini` imports; storage/database adapters are subpath exports (`@raurus/server/storage/{s3mini,r2,local}`, `@raurus/server/database/{memory,d1,turso,postgres,mongo,sql,local}`). Add new entries to `vite.config.ts` `pack.entry` and `package.json` `exports`.
- Schema validation lives in `src/schemas.ts` and `src/placeholders.ts` with ArkType; use `openapi()` metadata on procedures and oRPC `ORPCError` statuses mapped from `COMMON_ERROR_STATUSES`. Keep `@orpc/*` pinned together on the beta line.
- Admin HTML interpolates user text through React and keeps CSP (`script-src 'self'; style-src 'self'`), no-store, nosniff, and same-origin referrer headers; never expose public signup or open setup after the owner exists. Keep `adminPath` configurable and URL-encoded in framework route filenames (`%5Fraurus`, `[_]raurus`). Admin pages render with `<html className="dark">` by default; `src/auth/admin.css` uses CSS custom-property tokens with light defaults and `:root.dark` overrides, so theme changes stay in variables.
- The dashboard renders a wide shell (`main.wide`) with a sticky sidebar (brand, page list with saved placeholder counts, account email, logout), a header (selected page, account line, “Defaults live in code; edits are saved overrides; Publish promotes saved overrides.”, View site), overview stat cards (“Saved placeholders”), and type-colored Placeholder cards. Empty states say “No saved content yet — edit this page to override the template” rather than implying completeness. It loads same-origin `{adminPath}/dashboard.js` (`defer`), which reloads the dashboard on `window` `focus` or visible `visibilitychange` so page and Placeholder lists are refetched (or the server redirects to login after session loss). The script route is public static JS with `no-store`; other admin pages do not include it.
- Use Changesets at the repo root for public changes.

## Testing

- `pnpm --filter @raurus/server test` runs Node unit tests (in-memory SQLite, temp directories, fake D1/Postgres/Mongo/R2 clients, injected fetch for s3mini) covering content routes, upload lifecycle, authorization/origin checks, docs/spec, adapters, admin/auth routes, and `createRaurus` dispatch/dynamic base URL.
- `pnpm --filter @raurus/server typecheck` checks types; root `pnpm check` covers formatting, lint, and types. Build with `pnpm --filter @raurus/server build` (`vp pack`).
