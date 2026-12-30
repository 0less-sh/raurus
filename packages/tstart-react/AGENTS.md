# @raurus/tstart-react

TanStack Start React adapter for Raurus server-side page snapshots and client editing API. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md); research and decisions live in [server-side data fetch](../../docs/research/server-side-data-fetch.md).

## Peer dependencies

- `@tanstack/react-start` and `@tanstack/react-router` are peer dependencies, declared by host TanStack Start applications in addition to `react`/`react-dom`. They are also listed in `devDependencies` for local typecheck, tests, and builds.
- `README.md` documents the required peer dependencies and package entrypoints.

## Layout

- `src/index.tsx` — re-exports the `@raurus/react` client API (`RaurusEditableText`, `RaurusEditableLink`, `RaurusEditableImage`, providers, hooks, and types) and exports `RaurusStartProvider`: seeds `RaurusPageProvider` with the root loader snapshot, accepts `pagePaths`/`locale`, resolves the browser-facing `useLocation().publicHref` pathname (falling back to `pathname`) through the shared contract, remounts keyed by the resolved Page id, discards a stale snapshot after navigation, and installs `useBlocker` flush-before-navigate (blocks navigation when the flush fails). `src/provider-helpers.ts` holds the pure snapshot-option, flush-ref, and blocker helpers used by the provider and tests. `src/index.test.tsx` renders the provider inside a real memory-history `@tanstack/react-router` router and tests blocker helpers directly to cover snapshot matching, options forwarding, and blocker flush behavior.
- `style.css` — forwards `@raurus/react/style.css` through the `@raurus/tstart-react/style.css` export so users do not need a direct `@raurus/react` dependency.
- `src/server.ts` — `loadRaurusStartSnapshot(raurus, { request?, pathname?, locale?, pagePaths? })` runs in server functions/root loaders: reads the active Start request cookies via `getRequest()` and pathname via `getRequestUrl().pathname`, resolves the canonical Page id through `pagePaths`/locale, calls `raurus.getPageSnapshot(request, pageId)`, forwards session `Set-Cookie` values through `appendResponseHeader`, and throws `RaurusStartSnapshotError` (carrying `status`) on 401/403. Also exports `RaurusStartSnapshotInput` and `RaurusStartSnapshotError`.
- App usage imports `RaurusStartProvider` and editable components from `@raurus/tstart-react`, styles from `@raurus/tstart-react/style.css`, and server helpers from `@raurus/tstart-react/server`.
- Root route pattern: define `const getPageSnapshot = createServerFn({ method: "GET" }).handler(async () => loadRaurusStartSnapshot(raurus))`, attach `loader: async () => await getPageSnapshot()` to `createRootRoute`, and render `<RaurusStartProvider snapshot={Route.useLoaderData()}>` in `shellComponent`.

## Behavior

- Public pages read published snapshots only; draft content is fetched client-side after entering Edit mode and requires an authenticated session.
- Snapshot pages carry `canEdit` per session and the owner-only `hasUnpublishedDraft` hint (false for anonymous readers); treat HTML/RSC responses as dynamic (`no-store`) rather than shared-cacheable.
- Query params are excluded from page identity; `basePath`, rewrites, and locale Page policies use the `@raurus/core/page-paths` `RaurusPagePaths` contract. Admin/API routes stay fixed and should be excluded from i18n rewrites.
- Browser-facing `useLocation().publicHref` (pathname extracted via `@raurus/core/page-paths` and resolved through `pagePaths`/locale; `location.pathname` fallback) is the client Page id source rather than post-rewrite internal pathname; snapshot mismatch on hydration discards the snapshot and falls back to client fetch.

## Testing

- `vp test run` covers snapshot loading, cookie propagation, pathname normalization, custom `pagePaths`/locale/shared-locale resolution, status errors, and blocker wiring; `src/index.test.tsx` renders through a real memory-history router for provider snapshot/options/blocker coverage and `src/server.test.ts` runs inside the real Start server request scope (`createServerEntry`) for active request defaults, Set-Cookie forwarding, and 401/403 errors.
- `pnpm --filter @raurus/tstart-react typecheck` checks types; build with `pnpm --filter @raurus/tstart-react build`. The pack disables Rolldown's `moduleLevelDirective` check because the bundled entry preserves `"use client"`.
