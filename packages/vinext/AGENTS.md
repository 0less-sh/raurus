# @raurus/vinext

Vinext / Next App Router adapter for Raurus server-side page snapshots and client editing API. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md); research and decisions live in [server-side data fetch](../../docs/research/server-side-data-fetch.md).

## Peer dependencies

- `vinext` is a peer dependency, declared by host Vinext applications in addition to `react`/`react-dom`. It is also listed in `devDependencies` for local typecheck, tests, and builds.
- `README.md` documents the required peer dependency and package entrypoints.

## Layout

- `src/index.tsx` — re-exports the `@raurus/react` client API (editable components, providers, hooks, and types) and exports `RaurusVinextProvider`: client wrapper around `RaurusPageProvider` that accepts an optional serializable snapshot (omit for SPA/client-fetch mode), accepts `pagePaths`/`locale`, resolves the client pathname from `next/navigation` `usePathname()` through the shared contract, remounts keyed by the resolved Page id, and discards a stale snapshot after navigation. `src/provider-helpers.ts` holds the pure provider-props helper. `src/index.test.tsx` renders through the real vinext `next/navigation` shim (aliased in `vite.config.ts` for node tests) and real `@raurus/react` provider to cover snapshot matching/options forwarding.
- `style.css` — forwards `@raurus/react/style.css` through the `@raurus/vinext/style.css` export so users do not need a direct `@raurus/react` dependency.
- `src/server.ts` — `loadRaurusVinextSnapshot(raurus, { headers, cookies?, origin?, pathname?, locale?, pagePaths? })` resolves the public pathname through `pagePaths` and locale to a canonical Page id, calls `getPageSnapshot(request, pageId)`, and returns the serializable snapshot for Server Components; `loadRaurusVinextSnapshotResult` additionally returns `setCookies` for route handlers/actions that can mutate response cookies; `createRaurusPathnameRequestHeaders(pathname, requestHeaders)` builds middleware's `NextResponse.next({ request: { headers } })` headers; exports `RAURUS_PATHNAME_HEADER = "x-raurus-pathname"` and `RaurusVinextSnapshotError` (status on 401/403); pathname fallback headers and default snapshot origin are module-local constants.
- App usage imports `RaurusVinextProvider` and editable components from `@raurus/vinext`, styles from `@raurus/vinext/style.css`, and server helpers from `@raurus/vinext/server`.
- Root layout pattern: `const requestHeaders = await headers(); const cookieStore = await cookies(); const snapshot = await loadRaurusVinextSnapshot(raurus, { headers: requestHeaders, cookies: cookieStore.getAll(), origin })` then render `<RaurusVinextProvider snapshot={snapshot}>`. Root layouts do not run again on client navigation; later routes fetch on the client via `usePathname()` from `next/navigation` (provided by Vinext/Next).
- Proxy/middleware (`proxy.ts` in examples) composes `createRaurusPathnameRequestHeaders(pathname, request.headers)` with next-intl middleware (or equivalent) so the original browser pathname survives rewrites, excluding `/_raurus`, `/_next`, and static assets.

## Behavior

- Public pages read published snapshots only; drafts are fetched client-side after entering Edit mode.
- Set-Cookie from Better Auth session reads during Server Component render is not mutable in Next/vinext render phase (only actions/route handlers); route handlers can use `cookies().set()` or attach headers directly, and the loader returns only the serializable snapshot for RSC props.
- Snapshot pages carry `canEdit` per session and the owner-only `hasUnpublishedDraft` hint (false for anonymous readers), so root layouts using `headers()`/`cookies()` render dynamically (`no-store`).
- Client navigation with dirty draft edits flushes best-effort on unmount/route change; `beforeunload` warns on hard unload; App Router has no navigation blocker.
- Query params are excluded from page identity; `basePath`, rewrites, and locale Page policies use the `@raurus/core/page-paths` `RaurusPagePaths` contract. Middleware/proxies exclude `adminPath`/`apiPath` from locale rewrites.

## Testing

- `vp test run` covers pathname header normalization, cookie forwarding, snapshot loading, custom `pagePaths`/locale/rewrite resolution, invoke-path/header fallbacks, explicit cookie overrides, and 401/403 status errors; `src/index.test.tsx` renders the real provider and vinext navigation shim to cover snapshot/options forwarding and stale snapshot handling.
- `pnpm --filter @raurus/vinext typecheck` checks types; build with `pnpm --filter @raurus/vinext build`. The pack disables Rolldown's `moduleLevelDirective` check because the bundled entry preserves `"use client"`.
