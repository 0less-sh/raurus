# Server-side placeholder data fetch and framework adapters

Status: research / design notes, not implemented.

## Question

Is `@raurus/server` sufficient for server-side data fetching? If not, what should framework/meta-framework adapter packages provide?

## Answer

Core `@raurus/server` is sufficient as the HTTP data source, but not sufficient end-to-end for server-side fetching and SSR hydration.

Today:

- `createRaurus` exposes only `fetch(request): Promise<Response>`.
- Content endpoint: `GET {path}/pages/{pageId}` returns `{ pageId, placeholders }`.
- Session/capability endpoint: `GET {adminPath}/session` returns `{ authenticated, canEdit }`.
- `RaurusPageProvider` is `"use client"` and always calls `useRaurusPage`.
- `useRaurusPage` fetches placeholders + session in `useEffect` after mount; there is no `initialPlaceholders`, `initialCanEdit`, or snapshot option.
- `usePathname()` returns `/` from `getServerSnapshot()`, so it cannot supply the real SSR pathname.
- `RaurusEditable` renders JSX children; stored placeholder data is applied in its DOM `bind` callback, not during server render.

Therefore:

1. **Core additions are required** for the React layer to consume an SSR snapshot and avoid the initial client fetch.
2. **Thin framework-specific adapter packages are required** for request pathname extraction, cookie/session forwarding, framework loader/RSC wiring, cache policy, and navigation behavior.

Keep `@raurus/server` Request/Response-only per ADR-0002; do not embed framework loaders in it.

## Recommended split

### Core additions

- Framework-agnostic page snapshot type, e.g. `{ pageId, placeholders, canEdit }` with plain serializable fields.
- Server-side snapshot loader that reuses content/auth authorization rather than forcing a fake HTTP round trip where feasible.
- Expose configured content/admin paths and auth/content seams from `createRaurus` as needed.
- `RaurusPageProvider` / `useRaurusPage` initial snapshot support:
  - skip initial client fetch when snapshot matches current page
  - keep focus/visibility session revalidation
  - preserve save/upload/401/403 behavior
  - key/reset provider state on route change so old placeholders do not persist
- SSR rendering support for stored placeholder values if saved content must appear in server HTML (requires changing core editable rendering, not just provider seeding).

### Framework adapter packages

Separate packages per integration (likely `@raurus/tanstack-start` and `@raurus/vinext`/Next). Each provides:

- Server request pathname extraction, normalized identically to client `usePathname()`.
- Server-side snapshot loader using incoming cookies/headers and configured `apiPath`/`adminPath`.
- Route loader/server-function/RSC wiring:
  - initial request uses snapshot without client fetch
  - client navigation refetches/reloads new page
  - concurrent navigation cannot overwrite newer state
- Session/cookie forwarding and `Set-Cookie` propagation if reading session refreshes cookies.
- Cache policy: public placeholder content vs per-session `canEdit`; dynamic/no-store boundaries where needed.
- Runtime-safe wiring for Node and Cloudflare Workers; preserve dynamic `baseURL`, such as per-request origin.
- Client provider/component wrapper that accepts only serializable server data.
- Framework cache invalidation/revalidation after saves and asset changes.

Framework notes:

- **TanStack Start**: loaders are isomorphic; use server functions (`createServerFn`) with `getRequest`, `getRequestUrl`, `getRequestHeaders`; keep auth inside server functions, not `beforeLoad`.
- **Vinext/Next App Router**: async Server Components can use `next/headers` (`headers()`, `cookies()`); route params or middleware/proxy may be needed because root layouts do not expose pathname. Server → Client props must be serializable and functions cannot cross the boundary.

## Known edge cases and open questions

1. **Scope**: only remove the client fetch waterfall, or also put saved placeholder content in SSR HTML? The latter requires core renderer changes.
2. **Which data**: placeholders only vs session/capability vs assets vs dashboard lists; auth/caching differ.
3. **Pathname parity**: root layouts and dynamic routes; trailing slash; `basePath`; rewrites/i18n; encoded segments and `%2F`; query/hash; redirects.
4. **Query params**: current page identity is pathname-only; `/search?q=1` and `/search?q=2` share a page. Confirm intended.
5. **Hydration/navigation**: server/client pathname mismatch after rewrite/redirect; stale snapshot on navigation; dirty edits and debounced saves during navigation.
6. **Session/caching**: never embed per-user `canEdit` in shared/static/ISR/CDN HTML; static export/ISR/CDN/PPR consequences; session refresh cookies.
7. **Authorization parity**: direct repository reads must preserve `authorize`; `publicReads: false` error/redirect behavior; avoid leaking private reads.
8. **Serialization**: plain JSON records vs RSC/Seroval `Map`; escape `</script>` and HTML-sensitive content; no functions/class instances/`File`.
9. **Save lifecycle**: server seed must not trigger save/capture; debounced PUT, uploads, 401/403 expiry, `beforeunload` flush, multi-tab last-write-wins, loader invalidation after save.
10. **Errors/fallback**: server failure vs client retry; 404/401/500; SSR/hydration fallback parity; Suspense/streaming; function props crossing client boundary.
11. **XSS/content safety**: text placeholders may contain HTML; sanitize/escape policy if server-rendered; validate image URLs and links.
12. **Request isolation**: no module-scope caching of headers/cookies/session on Workers; concurrent requests/navigation isolation.
13. **Compatibility**: preserve client-fetch mode for static/non-SSR sites; root-layout provider patterns may need route-level/keyed provider once snapshots exist.
14. **Testing**: SSR output contains stored placeholders (if in scope); no duplicate initial client fetch; navigation loads new page once; focus/session expiry works; shared HTML lacks capability data; Workers build excludes Node-only adapters.

## Verification status

Research only; no code changes or tests run.
