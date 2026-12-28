# Dynamic paths, Page identity, and i18n integration

> Status: implemented 2026-12-28. Builds on [dynamic paths and i18n research](../research/dynamic-paths-and-i18n.md) and the existing Page snapshot and Browser editing decisions in [ADR-0005](0005-draft-published-page-snapshots.md), [ADR-0008](0008-browser-editing-without-server.md), and [ADR-0009](0009-separate-browser-framework-adapters.md).

Raurus Page identity and UI copy localization need one framework-agnostic contract shared by the server, framework adapters, React hooks, Browser editing, and the Admin surface. Applications already choose their own i18n library and routing strategy; Raurus should consume the resolved Page id and locale instead of importing an i18n library, detecting locales, or issuing redirects.

## Considered Options

- **Duplicate path normalization and copy strings in each package** — dropped. Three copies of the normalization rule and hardcoded English UI strings drift as `basePath`, locale paths, rewrites, and RTL/Raurus copy needs grow. One shared contract keeps server, client, and Browser editing consistent.
- **Make Raurus own locale detection, cookies, redirects, or framework routing** — dropped. Next.js, next-intl, Paraglide, TanStack Router, and next-i18next each own detection and URL localization differently; duplicating detection would conflict with their middleware, cookies, redirects, and hydration behavior.
- **Put the shared contracts in `@raurus/core-ui`** — dropped. `@raurus/server` is framework- and DOM-free and must not depend on a browser UI package. A tiny pure `@raurus/shared` package keeps contracts isomorphic and reusable by every package.
- **Bundle an i18n runtime or framework adapter per library** — dropped. The interface is two small pure contracts (`RaurusPagePaths` and `RaurusTranslator`). App/framework adapters translate locales and messages with their existing libraries in a few lines.
- **Use route templates such as `/blog/[slug]` as Page ids** — dropped as default. Human-facing pages are concrete URLs; sharing one Page across many dynamic URLs is an explicit resolver choice, not something Raurus infers.
- **Automatically translate stored Placeholder content or link values through the UI catalog** — dropped. Placeholders are page content keyed by Page id and locale policy; stored link values are authored content and must not be silently rewritten.

## Decision

### `@raurus/shared`: Page path contract

Add a pure, isomorphic `@raurus/shared` package exporting `RaurusPagePaths`, `normalizePageId`, basePath helpers, and default path-policy factories.

```ts
export interface RaurusPagePaths {
    resolvePageId: (input: { pathname: string; locale?: string }) => string;
    resolveHref: (input: { pageId: string; locale?: string }) => string | null;
}
```

- `resolvePageId` takes a browser-facing pathname (or href whose query/hash are ignored) and an optional app-resolved locale, and returns a canonical normalized path-like Page id. Default Page ids stay concrete public pathnames with deployment `basePath` stripped; aliases can map public paths to canonical routes through `rewrites`.
- `resolveHref` maps a canonical Page id and optional target locale back to a browser-facing pathname including `basePath`. It returns `null` for empty or unsupported mappings. Content API and Admin routes (`path`, `adminPath`, generated asset URLs) are fixed routes and never pass through `resolveHref`.
- `normalizePageId` is the single owner of the existing rules (`decodeURI` tolerating malformed escapes, leading `/`, trailing slash removal, root `/`); React, server, and Browser packages re-export or delegate to it instead of duplicating it. Explicit Page ids are canonical path-like strings and are normalized idempotently at boundaries.
- `@raurus/shared` also provides locale-policy factories over the same contract:
  - `createRaurusPagePaths({ basePath?, rewrites? })` — default concrete path ids;
  - `createLocaleQualifiedRaurusPagePaths({ locales?, defaultLocale?, localePrefix?, deLocalizePath?, localizePath? })` — independent per-locale Pages with canonical ids `/${locale}${canonicalPath}` and optional library-backed localized public URL mapping or prefix rules;
  - `createSharedLocaleRaurusPagePaths(...)` — locale-stripped Page ids shared across locales while `resolveHref` still produces localized public paths;
  - `createCookieLocaleRaurusPagePaths(...)` — locale-qualified Page ids for cookie-only localization where public URLs carry no locale segment.
- Parameterized routes remain concrete Pages by default (`/blog/hello` and `/blog/world` are distinct); `%2F` stays encoded and distinct from `/`. Apps that want route-template or shared collection content opt into an explicit resolver.
- Raurus never detects locale from `Accept-Language`, cookies, or paths and never redirects. Framework/i18n middleware remains responsible for detection, cookies, redirects, and localization; adapters pass the resolved locale and browser-facing pathname into the contract.

### `@raurus/shared`: Raurus UI copy contract

Export stable `raurus.*` message keys (`RAURUS_MESSAGE_KEY_ENUM` / `RAURUS_MESSAGE_KEYS`), `RaurusTranslator`, `createRaurusTranslator({ ...overrides })`, `translateRaurusMessage`, and the English fallback catalog (`RAURUS_MESSAGES_EN`).

```ts
export interface RaurusTranslator {
    (
        key: RaurusMessageKey,
        values?: Readonly<Record<string, string | number>>
    ): string;
}
```

- Keys cover Launcher, Drawer controls/forms/statuses/errors, Admin auth page labels, and Dashboard copy. Apps bind the translator to their library and locale (next-intl `useTranslations`, i18next `t`/`getFixedT`, Paraglide generated functions, or a plain override map). Raurus renders returned strings as text/attributes only; no HTML or React nodes cross the message boundary.
- Placeholder content is content, not Raurus UI copy. Stored link Placeholder values are not automatically localized. RTL/document `dir` and `lang` remain app responsibilities; Admin pages accept `adminLocale` for the `<html lang>` attribute.

### Package integration

- **`@raurus/core-ui`**: `RaurusOptions`/`RaurusState` gain `locale` and `translator`; `DEFAULT_DRAWER_HINT`/`DEFAULT_DRAWER_HINT_KEY` and a browser-specific Drawer hint key supply English defaults. Drawer/Launcher copy, labels, statuses, and errors re-sync when the translator or locale changes; explicit `drawerHint` remains a custom-copy override. The Provider forwards these options through the primitive.
- **Server snapshots and Admin (`@raurus/server`)**: `getPageSnapshot(request, pageId, { locale? })` accepts the adapter-resolved Page id and optional locale and includes `locale` on the snapshot without adding it when omitted. `RaurusAuthOptions`/`RaurusOptions` gain `translator`, `getTranslator(request)`, `viewSiteHref` (string or per-request resolver), and `adminLocale`. Admin auth pages render localized labels/titles; Dashboard shells carry the resolved Dashboard message map in `data-raurus-messages` and the localized/basePath-aware link target in `data-view-site-href`; the prebuilt Dashboard client localizes its labels from those supplied messages without bundling an i18n runtime. Admin and content API paths remain unlocalized and outside i18n middleware rewrites.
- **`@raurus/react`**: `useRaurusPage` accepts `pagePaths`, `locale`, and `translator`; it resolves the current browser pathname through `pagePaths.resolvePageId` and passes `locale`/`translator` to `RaurusProvider`; `RaurusPageProvider` forwards them. Snapshots gain optional `locale`. A locale switch mapping to the same Page id (shared-locale policy) keeps the Page store and dirty Draft state instead of remounting content.
- **Framework adapters (`@raurus/vinext`, `@raurus/tstart-react`)**: server loaders and client providers accept `pagePaths` and `locale`, resolve public pathnames through the shared contract, forward locale to `getPageSnapshot`, and compare resolved Page ids when checking snapshot freshness. Vinext continues capturing the browser pathname before rewrites in `x-raurus-pathname`; TanStack Start resolves from the browser-facing `location.publicHref` (falling back to `pathname`) rather than the post-rewrite internal pathname. Middleware/proxies must exclude `adminPath`, `apiPath`, and static assets from locale redirects; custom paths must generate matching exclusions.
- **Browser editing (`@raurus/browser`, `@raurus/browser-react`)**: controller/connect/hook options accept `pagePaths`, `locale`, and `translator`; Browser editing uses the same resolved Page id for IndexedDB records and renders translated Browser Drawer copy (including the browser-specific hint key). Explicit `pageId` remains supported, and a locale switch that resolves to the same Page id keeps the controller and content intact.

### Not included

- No automatic Page id migration or alias compatibility layer for existing stored Drafts, Published pages, asset metadata, or IndexedDB records when an app changes `basePath`, locale policy, or canonical routes. Such changes remain storage-key migrations.
- No bundled i18n library adapters, locale detection, redirects, cookie negotiation, or RTL layout engine; apps and framework adapters own those pieces and pass explicit inputs/results to the contracts.
- No guarantee that long catch-all Page ids beyond the server's existing 255-character identifier limit are accepted.

## Consequences

- `@raurus/shared` is a new public package depended on by `@raurus/core-ui`, `@raurus/server`, `@raurus/react`, `@raurus/browser`, `@raurus/browser-react`, `@raurus/vinext`, and `@raurus/tstart-react`; all packages continue to work with default settings and English copy without an i18n library.
- Apps can opt into `basePath`, locale-qualified/shared/cookie Page ids, localized/translated public path mapping via `deLocalizePath`/`localizePath`, and translated Raurus UI copy without changing content API or Admin route paths.
- Server snapshots and React types gain optional `locale`; Admin options gain translation/view-site configuration. Existing tests and responses without locale/translator remain unchanged.
- Future page-management links can use `resolveHref`; changing Page identity later requires an explicit migration/export-import path.
