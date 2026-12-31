# Server-side placeholder data fetch and framework adapters

Status: implemented (v1) on 2026-12-22. Decisions recorded 2026-12-21; see "Decisions" below.

> Update 2026-12-31: later decisions changed parts of the v1 record below. Page snapshots now include the owner-only `hasUnpublishedDraft` hint and Draft/Published page semantics follow [ADR-0005](../adr/0005-draft-published-page-snapshots.md); Drawer controls follow [ADR-0006](../adr/0006-drawer-position-modes-and-controls.md); the Dashboard is client-side per [ADR-0007](../adr/0007-client-side-dashboard-editing.md); Browser editing adds a no-server path per [ADR-0008](../adr/0008-browser-editing-without-server.md); `basePath`/rewrites/locale Page paths and i18n library adapters follow [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md); separate Raurus UI theme switching follows [ADR-0011](../adr/0011-separate-raurus-ui-theme.md); and the shared Page client now lives in `@raurus/client` (`createPageClient`, `createHttpPageStore`, `resolvePageTarget`), wrapped by `useRaurusPage`/`RaurusPageProvider` in both React and Vue. Current behavior lives in the current source and the ADRs/package `AGENTS.md` files; the text below remains the original 2026-12-21 research record.

## Question

Is `@raurus/server` sufficient for server-side data fetching? If not, what should framework/meta-framework adapter packages provide?

## Answer

Core `@raurus/server` is sufficient as the HTTP data source, but not sufficient end-to-end for server-side fetching and SSR hydration.

At research time:

- `createRaurus` exposes only `fetch(request): Promise<Response>`.
- Content endpoint: `GET {path}/pages/{pageId}` returns `{ pageId, placeholders }`.
- Session/capability endpoint: `GET {adminPath}/session` returns `{ authenticated, canEdit }`.
- `RaurusPageProvider` is `"use client"` and always calls `useRaurusPage`; this was the pre-implementation behavior (React `useRaurusPage` and Vue parity now share `@raurus/client` `createPageClient`).
- `useRaurusPage` fetches placeholders + session in `useEffect` after mount; there is no `initialPlaceholders`, `initialCanEdit`, or snapshot option.
- `usePathname()` returns `/` from `getServerSnapshot()`, so it cannot supply the real SSR pathname.
- `RaurusEditable` renders JSX children; stored placeholder data is applied in its DOM `bind` callback, not during server render.

Therefore:

1. **Core additions are required** for framework SSR layers to consume a snapshot and avoid the initial client fetch. (Resolved: `@raurus/server` `getPageSnapshot`, `@raurus/client`/framework bindings, and adapter loaders.)
2. **Thin framework-specific adapter packages are required** for request pathname extraction, cookie/session forwarding, framework loader/RSC wiring, cache policy, and navigation behavior.

Keep `@raurus/server` Request/Response-only per ADR-0002; do not embed framework loaders in it.

## Decisions (2026-12-21)

Scope: remove the initial client fetch when a framework can fetch on the server; keep client-only fetch as the fallback for SPA/CSR/static sites. Render saved Placeholder values into SSR HTML for `RaurusEditable` through framework-agnostic core helpers (`getInitialPlaceholder` + `resolvePlaceholderRender`) when the initial snapshot contains them (authored JSX renders only as fallback when no stored value exists or the snapshot is seeded after client-side fetch), so visitors and non-edit pages do not flash authored defaults before client `bind` applies stored values.

### Core surface

- `createRaurus` exposes a direct, request-scoped page snapshot loader (no loopback HTTP): `getPageSnapshot(request, pageId)` using the same `authorize({ request, operation: "page:read" })` path as the HTTP API, then the content repository + Better Auth session lookup. Returns a wire-safe snapshot `{ pageId, placeholders, canEdit, setCookies }` or a typed error (`status`, `message`).
- Normalize `pageId` exactly like client `usePathname()`: `decodeURI`, prepend `/`, strip trailing slashes, ignore query/hash (`%2F` stays encoded). Snapshot carries the normalized `pageId`; server `usePathname()` remains `"/"`.
- The provider tree is keyed/remounted by normalized `pageId` so Placeholder store state (initialized once from `initialPlaceholders`) cannot persist across route changes. If server and client `pageId` disagree after hydration (rewrite/i18n), discard the snapshot and fall back to client fetch.
- Client snapshot initializes `canEdit` and placeholders without an initial page/session fetch; focus/visibility session revalidation remains. Static/SPA sites keep the existing fetch behavior.
- Serialization: plain JSON `{ pageId, placeholders: PlaceholderData[], canEdit }`; client converts to `Map`. Escape HTML-sensitive JSON when inlining into HTML/RSC (`<` → `\u003c`, `</script>`). No functions, class instances, or `File` cross the server/client boundary.

### Authorization, errors, safety

- Snapshot loader must call the same authorizer (`page:read`) before repository reads; never bypass `publicReads: false`.
- SSR mapping: `401`/`403` fails the route with that status (no redirect to admin login for public content URLs, no placeholders in output); `404`/`500` go to the framework error boundary/response. Client navigation failures use the provider `errorFallback`. Session lookup failure defaults `canEdit: false`.
- Session refresh `Set-Cookie` headers from Better Auth must be attached to the SSR response.
- Stored text HTML is owner-controlled/trusted for v1 and applied client-side only. Validate Placeholder URLs at write and apply time: relative, `http(s)`, `mailto:`/`tel:` for links; relative, `http(s)`, `data:image/*` for images; reject `javascript:`, `vbscript:`, `data:text/html`.

### Capability and caching

- v1 SSR snapshot includes `canEdit` (per-session capability). Responses that embed it are dynamic and must not be shared-cached (`Cache-Control: private, no-store`); public/CDN/ISR caching is deferred. The loader shape keeps placeholders and capability separable so cacheable placeholder-only HTML plus client session check can be added later. Sessions are currently auth-only (`canEdit = authenticated`).

### Navigation and save lifecycle

- Provider lives at the root and derives the page id from the resolved dynamic route (server pathname via framework server function/headers/middleware; client `usePathname()`). Since root layouts/routes persist across client navigation, per-route loaders must supply the new snapshot (context/route data) or the client refetches; the root server code does not re-run per navigation.
- Dirty edits flush before client navigation where the router supports blockers (TanStack Start) and best-effort on unmount/navigation where it does not (Next App Router); `beforeunload` warns on hard unload. A failed flush should block navigation when a blocker exists.
- Query params are not part of page identity: `/search?q=1` and `/search?q=2` share one page. Custom `basePath`/rewrites/i18n pathname divergence was deferred in this original plan; [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md) now supports them through shared Page paths.

### Draft and publish

Edits must not go public until explicitly published. Chosen flow: draft rows + per-page published snapshot.

- Keep existing Placeholder rows as the draft working copy; autosave and flush-before-navigation write draft only.
- Add a per-page published snapshot (`page_id` primary key, serialized snapshot of the whole page, revision, `published_at`). Public `GET {path}/pages/{pageId}` and the SSR snapshot loader read published only; deletions are captured by replacing the whole-page snapshot.
- `POST {path}/pages/{pageId}/publish` builds the snapshot from current drafts atomically; publish is explicit and never triggered by navigation/flush. `saveStatus` surfaces draft-saved vs published separately. Repository seam grows published read/publish methods across adapters.
- Draft access goes through an authorized draft endpoint used only in owner Edit mode/preview; live URLs always SSR published content (no draft in live HTML). Bootstrap existing rows as published during migration. Draft concurrency remains last-write-wins (revision/If-Match deferred).
- **Draft assets (accepted for v1, future improvement):** Assets become publicly reachable as soon as upload completes (`GET {path}/assets/{id}`, or direct `publicUrl` CDN/bucket URL without the proxy route). Public snapshots never reference draft asset URLs, so drafts are unlisted-by-UUID, not access-controlled. Publish should validate referenced image assets are `ready`. Future hardening options: gate the proxy asset route by published-snapshot reference; or promote-on-publish with private draft storage/signed preview URLs and publish-only `publicUrl` (strict "draft asset never fetchable without authorization"). Note `publicUrl` objects bypass proxy-route gating.

### Runtime and packaging

- No module-scope request/header/cookie/session state; loaders take the current `Request` per call; request dedup only via framework/React request-scoped cache.
- `createRaurus` dynamic `baseURL` caches backends per origin; acceptable for a small fixed origin set; multi-tenant/arbitrary-origin requests need a bounded or per-request strategy (deferred).
- Ship adapter packages `@raurus/tstart-react` and `@raurus/vinext`, preserving client-fetch fallback. TanStack Start uses server functions (`createServerFn` + `getRequest*`) with auth inside server functions; Vinext/Next uses async Server Components/`next/headers` with serializable props and route-level snapshot supply because root layouts do not expose pathname. Migrate `examples/vinext`, `examples/tstart`, and `examples/tstart-cf`; acceptance tests cover SSR snapshot with no duplicate initial client fetch, navigation load-once/cancellation, draft/public isolation, focus/session expiry, shared HTML without capability caching, and Workers-compatible builds excluding Node-only adapters.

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

Separate packages per integration (likely `@raurus/tstart-react` and `@raurus/vinext`/Next). Each provides:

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

## Known edge cases and remaining open questions

Resolved by the decisions above: scope (#1), data (#2: placeholders + capability; assets/dashboard lists out of scope), pathname parity rules and query identity (#3, #4 partial), caching posture (#6), authorization/errors (#7, #10), serialization/XSS/URLs (#8, #11), save lifecycle/navigation flush (#9), request isolation (#12), compatibility (#13), and testing targets (#14). `basePath`/rewrites/i18n pathname handling was deferred in this original plan and is now supported through shared Page paths per [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md). Still open/deferred: cacheable HTML modes (ISR/CDN/static with capability resolved client-side); revision conflict checks for drafts; draft-asset access hardening; bounded backend cache for multi-origin dynamic `baseURL`.

Original unresolved list retained below for reference.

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

(2026-12-21 decisions resolve these; see "Decisions" above.)

## Verification status

Implemented 2026-12-22; see tests in `@raurus/react` (`raurus.test.tsx`, `use-raurus-page.test.tsx`), `@raurus/vue` (`use-raurus-page.test.ts`), `@raurus/client` (`http-page-store.test.ts`), `@raurus/server`, and the adapter packages. Server-side snapshot values render into SSR HTML for text, image, and link `RaurusEditable` targets; the shared Page client is exercised by both React and Vue bindings.
