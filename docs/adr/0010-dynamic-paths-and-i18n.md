# Dynamic paths, Page identity, and i18n integration

> Status: implemented 2026-12-28; amended 2026-12-29: `@raurus/core-ui` was renamed `@raurus/core` and now owns both the UI primitives and the Page path/i18n locale contracts (exported at root and via the pure server-safe `@raurus/core/page-paths` subpath); Raurus's own interface copy is English-only (no UI-copy translator or message catalog). Builds on [dynamic paths and i18n research](../research/dynamic-paths-and-i18n.md) and the existing Page snapshot and Browser editing decisions in [ADR-0005](0005-draft-published-page-snapshots.md), [ADR-0008](0008-browser-editing-without-server.md), and [ADR-0009](0009-separate-browser-framework-adapters.md).

Raurus **Page** identity needs one framework-agnostic contract shared by the server, framework adapters, React hooks, Browser editing, and the Admin surface. Applications already choose their own i18n library and routing strategy; Raurus should consume the resolved Page id and locale instead of importing an i18n library, detecting locales, or issuing redirects. Raurus's own interface (Launcher, Drawer, Admin surface, Dashboard) stays English-only.

## Considered Options

- **Duplicate path normalization and route policy in each package** — dropped. Copies of normalization and `basePath`/locale/rewrite behavior drift as integrations grow. One shared contract keeps server, client, and Browser editing consistent.
- **Make Raurus own locale detection, cookies, redirects, or framework routing** — dropped. Next.js, next-intl, Paraglide, TanStack Router, and next-i18next each own detection and URL localization differently; duplicating detection would conflict with their middleware, cookies, redirects, and hydration behavior.
- **Keep a separate pure `@raurus/page-paths` package and UI-only `@raurus/core-ui`** — dropped 2026-12-29. Splitting the contracts into another package was too intricate; the existing package is renamed `@raurus/core` because it owns more than UI, including dynamic Page path/i18n locale handling. `@raurus/core/page-paths` remains a pure subpath so server and framework code can import it without loading DOM, CSS, or Web Components.
- **Keep one broad shared package mixing path and UI-copy concerns** — dropped. UI-copy translation is unnecessary because Raurus's interface is English-only. Page path and Page identity rules live in `@raurus/core` (`@raurus/core/page-paths`), alongside the core Web Components.
- **Translate Raurus UI copy through an injected translator/message catalog** — dropped. Raurus's interface (Launcher, Drawer, Admin surface, Dashboard) is English-only; apps localize their own site copy, navigation, and content. No translator option, message-key catalog, or Admin locale is implemented.
- **Bundle an i18n runtime or framework adapter per library in core packages** — dropped. The core contract is the small pure `RaurusPagePaths` interface plus library-agnostic `deLocalizePath`/`localizePath` hooks. Future i18n-library support for different frameworks belongs in dedicated adapter packages built on `@raurus/core/page-paths`, not in Raurus core packages.
- **Use route templates such as `/blog/[slug]` as Page ids** — dropped as default. Human-facing pages are concrete URLs; sharing one Page across many dynamic URLs is an explicit resolver choice, not something Raurus infers.
- **Automatically translate stored Placeholder content or link values through a UI catalog** — dropped. Placeholders are page content keyed by Page id and locale policy; stored link values are authored content and must not be silently rewritten.

## Decision

### `@raurus/core/page-paths`: Page path contract

Add a pure, isomorphic module in `@raurus/core` exporting `RaurusPagePaths`, `normalizePageId`, basePath helpers, and default path-policy factories. It is exported from the `@raurus/core` root entry for app convenience and as the `@raurus/core/page-paths` subpath for server-safe and framework-adapter imports that must not load styles, Web Components, DOM, or UI SDK code.

```ts
export interface RaurusPagePaths {
    resolvePageId: (input: { pathname: string; locale?: string }) => string;
    resolveHref: (input: { pageId: string; locale?: string }) => string | null;
}
```

- `resolvePageId` takes a browser-facing pathname (or href whose query/hash are ignored) and an optional app-resolved locale, and returns a canonical normalized path-like Page id. Default Page ids stay concrete public pathnames with deployment `basePath` stripped; aliases can map public paths to canonical routes through `rewrites`.
- `resolveHref` maps a canonical Page id and optional target locale back to a browser-facing pathname including `basePath`. It returns `null` for empty or unsupported mappings. Content API and Admin routes (`path`, `adminPath`, generated asset URLs) are fixed routes and never pass through `resolveHref`.
- `normalizePageId` is the single owner of the existing rules (`decodeURI` tolerating malformed escapes, leading `/`, trailing slash removal, root `/`); React, server, and Browser packages re-export or delegate to it instead of duplicating it. Explicit Page ids are canonical path-like strings and are normalized idempotently at boundaries.
- `@raurus/core/page-paths` also provides locale-policy factories over the same contract:
  - `createRaurusPagePaths({ basePath?, rewrites? })` — default concrete path ids;
  - `createLocaleQualifiedRaurusPagePaths({ locales?, defaultLocale?, localePrefix?, deLocalizePath?, localizePath? })` — independent per-locale Pages with canonical ids `/${locale}${canonicalPath}` and optional library-backed localized public URL mapping or prefix rules;
  - `createSharedLocaleRaurusPagePaths(...)` — locale-stripped Page ids shared across locales while `resolveHref` still produces localized public paths;
  - `createCookieLocaleRaurusPagePaths(...)` — locale-qualified Page ids for cookie-only localization where public URLs carry no locale segment.
- The optional `deLocalizePath`/`localizePath` callbacks keep the module independent of any i18n library. Future framework/i18n-library integration packages can call their library's routing helpers inside those callbacks and depend on `@raurus/core/page-paths`; Raurus core packages never import an i18n runtime.
- Parameterized routes remain concrete Pages by default (`/blog/hello` and `/blog/world` are distinct); `%2F` stays encoded and distinct from `/`. Apps that want route-template or shared collection content opt into an explicit resolver.
- Raurus never detects locale from `Accept-Language`, cookies, or paths and never redirects. Framework/i18n middleware remains responsible for detection, cookies, redirects, and localization; adapters pass the resolved locale and browser-facing pathname into the contract.

### Raurus interface copy is English-only

Raurus's own interface copy is rendered as English strings directly. There is no `RaurusTranslator` contract, `raurus.*` message catalog, translator option, or Admin locale option. Apps localize their own content, navigation, and page metadata; framework integrations pass explicit `locale` only where it is needed to resolve a Page id. `drawerHint` remains an explicit custom-copy override for integrating surfaces.

### Package integration

- **`@raurus/core`**: the single core package owns framework-agnostic UI primitives (Web Components, `raurus` primitive, placeholder rendering helpers) and the pure `src/util/page-paths.ts` module (source is grouped under `src/ui/` for Web Components/primitive/placeholders/styles and `src/util/` for pure contracts). Its root entry imports styles and exports UI plus path contracts; the `./page-paths` subpath stays pure/isomorphic with no DOM, CSS, `fetch`, framework, or i18n-library imports. Interface copy stays English-only with no locale/translator options.
- **Server snapshots and Admin (`@raurus/server`)**: import path helpers from `@raurus/core/page-paths`, not the root entry. `getPageSnapshot(request, pageId)` accepts the adapter-resolved Page id, normalizes it with the shared rule, authorizes `page:read`, and returns `{ pageId, placeholders, canEdit, hasUnpublishedDraft }` without adding locale state. `RaurusAuthOptions`/`RaurusOptions` gain `viewSiteHref` (string or per-request resolver) so the Dashboard "View site" link can target a localized or `basePath`-prefixed home URL. Admin pages and the prebuilt Dashboard client remain English-only; Admin and content API paths remain unlocalized and outside i18n middleware rewrites.
- **`@raurus/react`**: `useRaurusPage` accepts `pagePaths` and `locale` to resolve the current browser pathname through the shared contract; explicit `pageId` still overrides resolution. `RaurusPageProvider` forwards page resolution options, snapshots gain no locale field, and a locale switch mapping to the same Page id (shared-locale policy) keeps the Page store and dirty Draft state instead of remounting content. `normalizePathname` delegates to `normalizePageId`; path helpers/types are re-exported from `@raurus/core/page-paths`.
- **Framework adapters (`@raurus/vinext`, `@raurus/tstart-react`)**: server loaders and client providers accept `pagePaths` and `locale`, resolve public pathnames through the shared contract, and compare resolved Page ids when checking snapshot freshness. Vinext continues capturing the browser pathname before rewrites in `x-raurus-pathname`; TanStack Start resolves from the browser-facing `location.publicHref` (falling back to `pathname`) rather than the post-rewrite internal pathname. Middleware/proxies must exclude `adminPath`, `apiPath`, and static assets from locale redirects; custom paths must generate matching exclusions.
- **Browser editing (`@raurus/browser`, `@raurus/browser-react`)**: controller/connect/hook options accept `pagePaths` and `locale`; Browser editing uses the same resolved Page id for IndexedDB records and renders English Browser Drawer copy. Explicit `pageId` remains supported, and a locale switch that resolves to the same Page id keeps the controller and content intact.
- **Future i18n libraries**: any Paraglide, next-intl, i18next, or framework-specific integration packages are separate adapters that depend on `@raurus/core/page-paths` and their chosen library. They must not add i18n detection, redirects, locale UI copy, or runtime dependencies to `@raurus/core/page-paths`, the `@raurus/core` root entry, or `@raurus/server`.

### Not included

- No automatic Page id migration or alias compatibility layer for existing stored Drafts, Published pages, asset metadata, or IndexedDB records when an app changes `basePath`, locale policy, or canonical routes. Such changes remain storage-key migrations.
- No bundled i18n library adapters yet; future library/framework integrations are separate packages built on `@raurus/core/page-paths`.
- No Raurus UI copy translation, locale detection, redirects, cookie negotiation, or RTL layout engine; apps and framework adapters own those pieces and pass explicit inputs/results to the contracts.
- No guarantee that long catch-all Page ids beyond the server's existing 255-character identifier limit are accepted.

## Consequences

- `@raurus/core` replaces `@raurus/core-ui` and owns both core UI primitives and Page path/i18n locale contracts; the separate `@raurus/page-paths` package was never needed. Raurus runtime/adapter packages depend on `@raurus/core` (or import its pure `./page-paths` subpath); `@raurus/server` consumes only the pure subpath in its bundle/runtime graph, so it stays framework/DOM-free.
- Apps can opt into `basePath`, locale-qualified/shared/cookie Page ids, and localized public path mapping via `deLocalizePath`/`localizePath` without changing content API or Admin route paths.
- Admin options gain `viewSiteHref` for localized/basePath-aware "View site" links; snapshots and React types carry no locale field or translator options.
- Future page-management links can use `resolveHref`; changing Page identity later requires an explicit migration/export-import path.
