# Research: dynamic paths, Page identity, and i18n integration

> **Status (2026-12-29; updated 2026-12-31): implemented.** The `@raurus/core/page-paths` Page path contract, core/server/React/Vue/Browser/framework-adapter integration, and Admin `viewSiteHref` configuration now ship per [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md), along with separate i18n library adapters `@raurus/paraglide`, `@raurus/next-intl`, and `@raurus/i18next` (apps install an adapter without declaring/importing `@raurus/core` directly). Raurus's own interface copy is English-only; the UI-copy translator/message-catalog proposal below was not adopted. Examples demonstrate Paraglide JS (`tstart`/`tstart-cf`) and next-intl (`vinext`) localized dynamic routes with locale-qualified Page drafts and localized app content, plus dynamic URL Browser editing in plain HTML, React, and Vue (`plain-html-no-server`, `react-no-server`, `vue-no-server`). This note remains the research record; the ADR records the shipped decisions and deferred migration follow-ups.

Research date: 2026-12-28. Status: historical research note; implemented by ADR-0010.

Related: [ADR-0002](../adr/0002-fetch-first-backend-server.md), [ADR-0005](../adr/0005-draft-published-page-snapshots.md), [ADR-0008](../adr/0008-browser-editing-without-server.md), [ADR-0009](../adr/0009-separate-browser-framework-adapters.md), [server-side data fetch research](server-side-data-fetch.md), [browser editing research](browser-editing-without-server.md), [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md), [roadmap](../roadmap.md).

## Question

Two roadmap items in Shared foundations:

1. How do parameterized routes, i18n locale paths, and path rewrites map to normalized **Page** ids consistently across the server, framework adapters, **Browser editing**, and admin links?
2. What is a framework-agnostic i18n integration interface for libraries such as Paraglide, next-intl, i18next, and similar, covering locale detection, localized path/URL resolution and link generation, and UI copy localization without breaking Page identity, path rewrites, Browser editing, admin routes, or framework/meta-framework adapters?

## Short answer

- Keep the current concrete-Page model as the default: each distinct browser-facing URL path is a **Page**, dynamic route parameters are concrete values in that path, and route templates such as `/blog/[slug]` are not Page ids. Sharing one Page across many dynamic URLs is an explicit resolver choice, not a default.
- Add one small, pure, isomorphic Page-path contract shared by the server snapshot loader, client hooks/providers, **Browser editing**, and admin link generation. It resolves a browser-facing pathname plus the app-resolved locale to a canonical **Page** id, and optionally resolves a Page id back to a localized browser path. Raurus must not import an i18n library or call framework-only pathname APIs inside this contract.
- Locale is explicit data, not ambient state. The app's i18n library owns locale detection; the framework adapter passes the resolved locale into Raurus alongside the resolved Page id. A **Page snapshot** carries no locale field (locale is only a resolver input), and Raurus must not implement its own `Accept-Language`, cookie, or redirect negotiation.
- Decide content locale policy explicitly per app: locale-qualified Page ids for independently translated content, locale-stripped Page ids only when all locales genuinely share the same overrides, and locale-qualified ids for cookie-only localized content. Locale in a URL is not enough by itself; cookie-only localization needs the same isolation.
- i18n integration should keep the **Page path resolver** (identity and localized link resolution) narrow and library-agnostic. Raurus's own interface copy is English-only, so no Raurus UI translator contract is needed; locale detection, app navigation/link components, translated site content, and framework-specific i18n adapters remain owned by the application or separate adapter packages.
- Content API and **Admin surface** paths stay fixed and unlocalized. i18n middleware/proxies must exclude them, and admin links must not run through localized `<Link>`/locale-prefix helpers. The Dashboard "View site" link, currently hardcoded to `/`, needs a configurable localized/basePath-aware target.
- Existing stored Drafts, Published pages, asset metadata, and Browser content are keyed by the old pathname-derived Page id. Changing Page identity rules is a data-keying change and needs an explicit migration or compatibility strategy.

## Current state

### One normalization rule, implemented three times

Raurus currently uses the same algorithm in three packages:

- `packages/server/src/page-id.ts` — `normalizePageId`
- `packages/react/src/hooks/use-pathname.ts` — `normalizePathname`
- `packages/browser/src/page-id.ts` — `normalizeBrowserPageId`

The rule is: `decodeURI` once (tolerating malformed escapes), prepend `/`, strip trailing slashes, and map the empty/root result to `/`. Queries and hashes are assumed absent because callers pass a pathname; the current tests also document preserving them if they are present in the input. `decodeURI` deliberately leaves `%2F` encoded, so `/a%2Fb` is distinct from `/a/b`.

Page ids flow through the whole storage stack:

- Server content routes (`packages/server/src/router.ts`) treat `{pageId}` as an opaque URL path segment and repository key.
- `getPageSnapshot(request, pageId)` in `packages/server/src/raurus.ts` calls `normalizePageId` again.
- React's and Vue's `useRaurusPage` (`packages/react/src/hooks/use-raurus-page.ts`, `packages/vue/src/hooks/use-raurus-page.ts`) derive the id from `usePathname()`/the shared `resolvePageTarget`, normalize an explicit `pageId`, and use `@raurus/client` to build API URLs from it.
- Browser editing derives the id from `window.location.pathname` (`packages/browser/src/session/browser-raurus-controller.ts`) and normalizes an explicit `pageId`; `useRaurusBrowser` in `@raurus/browser-react` and `@raurus/browser-vue` also normalizes explicit ids.
- The server's `Identifier` schema (`packages/server/src/placeholders/index.ts`) limits URL path identifiers to 1–255 characters. Very long catch-all paths can therefore normalize successfully on the client and still fail server validation.

Because explicit Page ids are normalized again at multiple boundaries, any custom identity scheme that is not a normalized pathname (for example a locale-qualified key with a separator) can be rewritten differently by different packages. Page id resolution needs one owner.

### "Pathname" means different things in different frameworks and i18n libraries

The browser-facing URL and the framework's internal route pathname diverge under rewrites and locale handling:

| Context | What its pathname represents |
| --- | --- |
| Next.js `usePathname()` | Browser-facing URL pathname on the client; excludes `basePath`. Next's docs explicitly warn that config/proxy rewrites can make the server-rendered value differ from the browser URL and cause hydration mismatches. |
| next-intl navigation `usePathname()` | Internal pathname **without** locale prefix; with `pathnames`, dynamic routes return the template (for example `/news/[articleSlug]`), not the concrete URL. |
| next-intl `getPathname()` | Localized external pathname, but it returns the bare pathname **without** Next.js `basePath`. |
| Paraglide middleware | De-localizes the request URL before the app handler (`/de/about` → `/about`) and can issue 307 locale redirects; generated `localizeHref`/`deLocalizeHref` are the bidirectional client/server helpers. |
| TanStack Router `useLocation()` | `location.href`/`pathname` is the internal URL after `rewrite.input`; `location.publicHref` is the browser-visible URL after `rewrite.output`. `basepath` is composed as an outer rewrite. |
| TanStack Start server reading | `getRequestUrl()` reads the incoming request URL from the active Start request; with router rewrites this can be the public incoming path while the client router's internal pathname is rewritten. |
| Paraglide + TanStack Start | Paraglide's docs warn that Start handles URL rewriting through router `rewrite`, so the middleware must receive the original request and Start must not double-localize, or redirect loops occur. |

Raurus currently mixes these sources: Vinext reads a middleware-injected `x-raurus-pathname` header on the server and `next/navigation` `usePathname()` on the client; TanStack Start reads `getRequestUrl().pathname` on the server and `useLocation().pathname` on the client. Without rewrites or locale prefixes they agree. With either, they can disagree, causing the snapshot to be discarded, a different Page to load, or an edit to write to the wrong Page.

### Admin links and Browser editing gaps

- The Drawer's "Open dashboard" link uses `dashboardUrl` (from `adminPath`, default `/_raurus`) and its logout form posts to `${adminPath}/logout`. These are fixed Admin surface routes as designed.
- The Dashboard "View site" link was hardcoded to `/` at research time; `viewSiteHref` now configures it (ADR-0010).
- Admin HTML and Dashboard strings are hardcoded English; core's Drawer, Launcher, save copy, and framework hook error copy are also hardcoded English. Raurus UI copy remains English-only (no message key/translation seam).
- Browser editing now accepts `pagePaths`/`locale` for Page identity; existing IndexedDB records remain keyed by the old pathname-derived ids when an app adopts locale-qualified Page ids (ADR-0010 notes this migration requirement).
- `connectBrowserRaurus`, `useRaurusBrowser` in React/Vue, `useRaurusPage`, and framework providers all share the resolver; the historical gap was that each originally assumed normalized URL pathnames.

## Dynamic paths and Page identity

### Parameterized routes

Use the framework's concrete public URL pathname as the default Page identity input:

- `/blog/hello` and `/blog/world` are two Pages. Their route template `/blog/[slug]` is only a routing pattern.
- Dynamic params are part of the concrete pathname; Raurus does not need the framework's `params` object to distinguish them.
- Optional params and catch-alls still produce concrete paths: `/docs`, `/docs/a`, and `/docs/a/b` are distinct unless an explicit resolver maps them together.
- `%2F` remains encoded by `decodeURI`, so a slug containing an encoded slash does not collapse onto a slash-separated route. Using framework `params` as identity input would be worse here because frameworks decode params differently; pathname-based identity keeps the encoded boundary.
- A static route and a dynamic route that resolve to the same public URL share one Page, because the visitor and owner see one URL. The framework already chose which component renders; Raurus does not need to know the route kind.
- Passing all instances of a dynamic route through one shared Page id (for example resolving every article to `/blog/[slug]` or a collection id) is possible only through an explicit resolver. That makes Draft, Published page, Browser content, and Publish apply to every matching URL at once. It is a content-sharing choice, not a default and not something Raurus should infer.

### `basePath` and path rewrites

Separate three URL concepts:

1. **Browser-facing site pathname**: origin-less path the visitor sees; may include deployment `basePath`, locale prefix, and localized path segments.
2. **Framework/internal route pathname**: what the router matches after stripping `basePath`, locale prefixes, or rewrites. It can be a route template rather than a concrete path.
3. **Raurus service paths**: configured `apiPath` and `adminPath` (and upload/asset paths built from them). These are fixed app routes, not localized content Pages.

Recommendations:

- Do not include deployment `basePath` in the canonical Page id. Moving an app from `/` to `/docs` should not orphan content; strip `basePath` on a segment boundary before normalizing. `resolveHref` adds `basePath` back for links. Next.js `usePathname()` already omits it, next-intl's `getPathname()` omits it, and TanStack composes it as an outer rewrite; adapters must normalize this consistently rather than passing whichever pathname an API returns.
- Treat framework/proxy rewrites in two categories:
  - **Routing aliases** (legacy `/old-about` → `/about`, proxy rewrites): by default the public URL path is the Page id, so `/old-about` and `/about` are separate Pages. If edits should follow the canonical destination, an app-supplied resolver maps aliases to the destination Page id on both server and client. Do not rely on the rewritten request URL alone: client APIs usually keep the public URL, while servers often see the rewrite destination.
  - **Locale path translation** (next-intl `pathnames`, Paraglide `urlPatterns`, rewritten `/de/über-uns` ↔ internal `/about`): this is bidirectional path resolution. Use the library's localize/de-localize helpers or an explicit route map in the resolver, and keep Page identity independent of the external spelling if translated URLs may change.
- Capture the original browser-facing URL before middleware/router rewrites for Raurus snapshot resolution. In Next.js, Proxy executes before `beforeFiles`/`afterFiles` config rewrites, and next-intl's proxy itself returns a redirect or rewrite; a composed proxy must preserve the Raurus pathname/Page id header on the rewritten request while keeping next-intl's cookies and rewrite headers. In TanStack Start, use `location.publicHref` (or the router's output URL helper) on the client and the original request URL on the server, not internal `location.pathname`.
- Do not run two localization layers. If TanStack Router's `rewrite` calls Paraglide's `deLocalizeUrl`/`localizeUrl`, pass Start's original request through `paraglideMiddleware` (or omit URL de-localization there) as Paraglide documents; otherwise locale prefixes are stripped/localized repeatedly.

### Locale and Page identity policies

An app needs one explicit policy. All three are supported by the same resolver contract:

| Policy | Canonical Page id | Draft / Published / Browser content | When to use |
| --- | --- | --- | --- |
| **Per-locale content** (recommended default for localized public pages) | Locale-qualified canonical route, e.g. `/${locale}${canonicalPath}` (`/de/about`) or a deterministic equivalent. It need not equal the localized public URL (`/de/über-uns`). | Independent per locale; translating content means editing each locale's Page; Dashboard lists each locale separately. | Marketing/docs pages whose text differs by language. |
| **Shared content across locales** | Locale-stripped canonical route, e.g. `/about` or `/account`. | One Page shared by all locale URLs; switching locale shows the same overrides while Raurus interface copy stays English-only. | Shared boilerplate/brand/media content, or a single-copy site with translated navigation/URLs. |
| **Cookie-only locale, no locale URL** | Pathname alone is ambiguous; qualify with resolved locale, e.g. `/${locale}${pathname}`. | Independent per locale even though URLs are identical. | next-intl `localePrefix: 'never'`, next-i18next cookie-only/no-locale-path mode, Paraglide cookie strategies without URL patterns. |

A visible locale prefix does not prove content should be independent (some sites share one Page across locales), and no visible prefix does not prove content is shared (cookie-only sites usually still have translated copy). The ADR should pick a default; per-locale isolation is the safer default because it prevents one locale from overwriting another's Draft/Published page.

Page ids stay URL-friendly strings because they already appear in API path segments, Dashboard query parameters, and Raurus tests. A locale-qualified id such as `/de/about` is a content key, not necessarily a publicly resolvable URL. `resolveHref` is what maps it to `/de/über-uns` (or `/about` for the default locale).

### Recommended Page path contract

Define this in a framework-neutral, browser-safe module used by all packages (exact package/module name is an implementation/ADR choice):

```ts
export interface RaurusUrlContext {
    /**
     * Browser-facing pathname, origin-less, including deployment basePath
     * when present. Query strings and hashes are excluded by contract.
     */
    pathname: string;
    /** Locale resolved by the app's i18n runtime. Omit for locale-independent sites. */
    locale?: string;
}

export interface RaurusPagePaths {
    /**
     * Pure, isomorphic Page identity policy. Must return the same id for
     * the same input on the server, client, and Browser editing.
     */
    resolvePageId: (input: RaurusUrlContext) => string;

    /**
     * Resolve a canonical Page id and optional target locale back to a
     * browser-facing pathname including basePath. Used for admin/page links;
     * return null when the mapping is unknown.
     */
    resolveHref: (input: { pageId: string; locale?: string }) => string | null;
}
```

Important properties:

- **Default implementation preserves today's ids**: strip deployment `basePath`, apply the existing `decodeURI`/leading-slash/trailing-slash rules to the concrete browser pathname, and ignore query/hash. Existing server and Browser records remain addressable.
- **Inputs are browser-facing**. If a framework gives a basePath-stripped or rewritten pathname, the adapter uses the original browser pathname or adds `basePath`/applies the shared mapping before calling `resolvePageId`; it must not pass a mixture of internal and external paths.
- **Explicit Page ids are opaque after resolution**. `getPageSnapshot`, React/Vue hooks, Browser hooks/controllers, and stores must not normalize an already-resolved explicit `pageId` with a different path rule. Raw pathname inputs go through `resolvePageId`; explicit ids go straight to storage/API keys (validated for non-empty/length/URL encoding, not path-rewritten).
- **`resolveHref` is for links, not for content API or Admin surface paths**. `adminPath`, `apiPath`, and generated asset URLs remain fixed config and are not passed through locale localization or `resolveHref`.
- **Locale is explicit**. Resolver helpers that need library runtime state (for example Paraglide `getLocale()` inside request scope, next-intl `useLocale()`, react-i18next `i18n.language`) are called by the framework adapter, which then calls the pure contract with the captured locale. Do not call ambient i18n getters from the shared resolver itself.
- **No hidden detection/redirects**. Raurus never selects a locale from `Accept-Language`, cookies, or paths. The i18n middleware/router remains responsible for redirects and setting locale cookies.
- **Changing identity is a migration**. Adding/removing locale from ids, stripping aliases, or changing `basePath` handling changes repository keys and IndexedDB keys. Plan a one-time mapping/export/import or preserve old ids for existing deployments. Assets record `pageId` metadata too, and Browser asset cleanup is based on references across stored Page records.

## Consistency requirements by boundary

| Boundary | Requirement |
| --- | --- |
| Content API (`@raurus/server`) | Treat `{pageId}` as an opaque encoded key after resolution. Content API and Admin routes stay unlocalized and outside i18n rewrites. Validate final id length consistently (currently `Identifier` caps at 255; decide whether long paths are rejected or the limit changes). |
| Server `getPageSnapshot` | Accept the already-resolved canonical Page id rather than re-normalizing with a conflicting path rule. Callers loading from a raw URL resolve first with the shared resolver. |
| Framework snapshot loaders | Capture the public pathname before rewrites, resolve `{ pathname, locale }` to `pageId` with the same shared policy, pass that id to `getPageSnapshot`, and return `{ pageId, placeholders, canEdit, hasUnpublishedDraft }`. Stale-snapshot checks compare resolved Page ids, not raw internal pathnames. |
| React/Vue server/client hooks and providers | Accept a resolver + explicit locale (or explicit pre-resolved `pageId`), key Provider state by resolved Page id, and flush dirty edits before navigation to a different Page. A locale switch that maps to the same Page id (shared content) must not reset the Placeholder store or lose Draft edits. Raurus UI copy stays English-only. |
| Browser editing (`@raurus/browser`, `@raurus/browser-react`, `@raurus/browser-vue`) | Use the same resolver or explicit resolved Page id in `createBrowserRaurusController`, `connectBrowserRaurus`, and useRaurusBrowser; do not re-normalize explicit ids. Same Page id = same IndexedDB record; locale-qualified ids create separate Browser content per locale. Browser Drawer copy stays English-only. |
| Admin surface and Dashboard | Keep admin routes unlocalized. Drawer Dashboard/logout links stay fixed `adminPath` links. Replace hardcoded Dashboard "View site" `/` with a configured or resolved locale/basePath-aware target. Page links use canonical Page id in Admin query state; future page-management links use `resolveHref` to open the public localized URL. |
| i18n framework middleware/proxy | Exclude `adminPath`, `apiPath`, static assets, and framework internals from locale redirects/rewrites (Next `proxy` matcher, Paraglide `routeStrategies` with `exclude: true`, next-intl matcher, equivalent for other frameworks). Custom paths must generate matching exclusions. |
| SSR/cache boundaries | Snapshots already carry per-session `canEdit` and are `no-store`. If locale is included, keep it request-scoped; future cacheable/ISR HTML must vary by locale and still avoid leaking owner state. |

## i18n integration interface

> **Adopted scope (2026-12-29; updated 2026-12-30):** the Page path resolver shipped in `@raurus/core/page-paths`, and separate adapter packages `@raurus/paraglide`, `@raurus/next-intl`, and `@raurus/i18next` now build on it (apps install an adapter rather than declaring/importing `@raurus/core` directly). Raurus's own interface copy is English-only, so the Raurus UI translator/message-catalog proposal in this historical research section was not adopted, and `getPageSnapshot`/snapshots carry no locale. The library notes remain the historical basis for the adapter packages and app-owned content localization.

### Responsibility split

| Concern | Owner | Raurus role |
| --- | --- | --- |
| Locale detection and persistence | App's i18n library/framework routing | Consume the resolved locale; never implement detection, cookies, or redirects |
| Localized route resolution, rewrites, app links | Framework router + i18n library | Use the shared Page path resolver; do not import the library or replace the app's `Link`/router APIs |
| Raurus UI copy | English-only Raurus interface | Render English strings directly; no translator or message catalog |
| Page content translation | **Placeholder** overrides per Page/locale | Store and edit content under the resolved Page id; do not send Placeholder values through UI catalogs |
| Link Placeholder values | Developer-authored or owner-edited content | Do not automatically localize stored `link` values; authors/app markup choose localized URLs |
| Admin copy and links | App config + fixed English Raurus copy | Keep Admin interface copy English-only and Admin routes/links unlocalized; configure `viewSiteHref` for the site link |

### Locale propagation

> **Adopted shape (2026-12-30):** locale is passed only into the Page path policy at server, client, and Browser editing boundaries; Page snapshots still carry no `locale` field, and Raurus UI copy stays English-only. The propagation notes below remain the original research proposal.

Add an optional resolved locale wherever Raurus renders or loads a Page:

- **Server**: framework adapter resolves locale once per request (for example next-intl `getLocale()`, Paraglide `getLocale()` within middleware context, next-i18next/request locale, i18next `getFixedT`/request-scoped instance) and passes the resolved `pageId` to `getPageSnapshot` / snapshot loader. Snapshots carry no `locale` field (ADR-0010).
- **React/Vue client**: hooks/providers accept `locale?: string` and receive `locale` from the app's library (`useLocale()`, Paraglide `getLocale()`, `useTranslation().i18n.language`, route context). The hook uses the current locale for resolver input; hydration must not silently switch locale content mid-render, and Raurus UI copy stays English-only.
- **Browser editing**: `useRaurusBrowser` in `@raurus/browser-react`/`@raurus/browser-vue`, `createBrowserRaurusController`, and `connectBrowserRaurus` accept explicit locale/resolved Page id (or resolver) for Page identity; Browser Drawer copy stays English-only. Plain HTML examples can resolve `pageId` from `location` and their routing library before calling `connectBrowserRaurus`.
- **Admin surface**: Raurus Admin interface copy stays English-only and `<html lang>` stays `en`; configure `viewSiteHref` rather than adding an Admin locale.

Full document navigation is the safest locale-change behavior for URL-routed SSR (next-intl and Paraglide both recommend/document full reloads or redirects for URL locale changes). In-app locale switches that keep the same Page id must still flush dirty edits and update copy without resetting content.

### Raurus UI copy contract

> **Not adopted (2026-12-29):** Raurus interface copy is English-only, so no translator contract or `raurus.*` catalog is implemented. The proposal below is retained as historical research only.

Define stable, versioned message keys in Raurus, namespaced under `raurus.*` (for example `raurus.launcher.editPage`, `raurus.launcher.draftSaved`, `raurus.drawer.exitEditMode`, `raurus.drawer.hint`, `raurus.drawer.position.auto`, `raurus.drawer.status.saving`, `raurus.drawer.status.saved`, `raurus.drawer.status.published`, `raurus.drawer.status.nothingToPublish`, `raurus.drawer.publishFailed`, `raurus.drawer.image.import`, `raurus.save.failed`, `raurus.admin.viewSite`, `raurus.admin.signIn`). Ship an English fallback catalog and export the key union + parameter types.

```ts
export type RaurusMessageValues = Readonly<
    Record<string, string | number>
>;

export interface RaurusTranslator {
    (
        key: RaurusMessageKey,
        values?: RaurusMessageValues
    ): string;
}
```

- The app binds the translator to its library and locale: i18next `i18next.t(key, values)` or a fixed-`lng` `t`, next-intl `useTranslations("raurus")`/`getTranslations("raurus")` (keys renamed without the prefix if desired), Paraglide generated message functions mapped by key, or a plain object/presence fallback with no i18n library.
- Keep values to plain strings/numbers and named interpolation (`{count}`, `{id}`). The app's translator handles ICU/plural rules. Raurus renders returned strings as text/attributes (`textContent`, `aria-label`, `title`), never as HTML; no React nodes cross the message boundary.
- ~~Pass `translator` and `locale` to the Provider (core / React / Browser adapters) so Drawer, Launcher, status copy, and error copy update when locale changes.~~ Not adopted: Raurus UI copy is English-only. `drawerHint` remains an explicit custom-copy override.
- ~~Server-rendered Admin pages use a per-request translator with the same keys; the prebuilt Dashboard client receives its resolved message set from the server shell.~~ Not adopted: Admin and Dashboard copy are English-only (ADR-0010).
- Placeholder text is content, not Raurus UI copy. Do not mutate stored link Placeholder values or translate Raurus interface copy; validation/server API errors remain stable English for compatibility.
- RTL/document direction (`dir`, `lang`) stays the app's responsibility on `<html>`; the translator contract only covers Raurus-owned strings and labels.

### Library mapping

#### next-intl

- Locale detection: `createMiddleware(routing)` negotiates path prefix → cookie → `Accept-Language` → default, sets locale cookie, and handles redirects/rewrites. `localePrefix` supports `always`, `as-needed`, `never`, and custom prefixes; `domains` handles domain-based locales. `localeDetection: false` makes URL/domain the only source.
- Paths/links: `defineRouting({ pathnames })` maps internal routes to localized external paths, including dynamic `[param]` and catch-all segments; next-intl's middleware rewrites incoming external paths to internal routes. `Link`, `redirect`, `useRouter`, and `getPathname` apply locale and pathnames; `getPathname` returns the bare path and needs manual `basePath` prefixing. Navigation `usePathname()` returns the internal locale-stripped path and, with `pathnames`, returns the route template for dynamic routes, so it is **not** a concrete Page id source.
- Adapter mapping: resolve `pageId` from a concrete canonical pathname (from browser URL or route params plus template resolution) and `useLocale`/`getLocale`; use `getPathname`/localized navigation helpers in `resolveHref`; use `useTranslations`/`getTranslations` for Raurus copy.
- Integration constraints: compose next-intl's proxy with Raurus's original-pathname capture before its rewrite, preserve the Raurus header on the rewritten request, and exclude `/_raurus` plus the content API path/static assets in the matcher. With `basePath`, matcher paths are relative to it and `/` must be included; `usePathname` already excludes `basePath` while `getPathname` needs it added back. Static export disables middleware negotiation and `pathnames` rewrites (documented limitations).

#### Paraglide JS

- Locale detection: compile `strategy` is a first-match fallthrough chain (`url`, `cookie`, `preferredLanguage`, `localStorage`, `baseLocale`, custom strategies). On the server the initial document request cannot read `localStorage`; use server-visible `cookie` if a stored preference must affect SSR. `getLocale()` is request-scoped through middleware's `AsyncLocalStorage`; call it inside the request context.
- Paths/links: `urlPatterns` (`URLPattern` syntax) model prefixes, translated pathnames, domains, no-prefix routes, and `basePath` patterns. Server helpers are `deLocalizeUrl`/`localizeUrl`; client helpers are `deLocalizeHref`/`localizeHref`. `paraglideMiddleware` detects locale, delocalizes the request URL passed to the app (`/de/about` → `/about`), redirects document requests when needed, and isolates locale state. `routeStrategies` with `exclude: true` skips i18n behavior for Admin/API routes; it checks rules in declaration order.
- Adapter mapping: a typical locale-qualified Page id is `/${getLocale()}${deLocalizeHref(publicPathname)}` (or the equivalent canonical route helper); `resolveHref` uses `localizeHref(canonicalPath, { locale })` plus `basePath` handling. Compile messages into generated functions and map Raurus keys to them for UI copy.
- Integration constraints: in TanStack Start use router `rewrite.input = deLocalizeUrl` and `rewrite.output = localizeUrl`, and pass the original request through Paraglide middleware to avoid double rewriting/redirect loops. In Next, follow the Paraglide middleware example plus route exclusions. Paraglide notes client-side `shouldRedirect` for post-hydration URL canonicalization in SPAs and warns against mixing reactive locale switches with URL-routed SSR.

#### i18next / react-i18next / next-i18next

- i18next itself is a translation/resource runtime with language detectors (`i18next-browser-languagedetector`, `i18next-http-middleware`); it does not define URL locale routing. UI copy maps naturally to a translator (`t` or `getFixedT(locale)`; `useTranslation` on React). `supportedLngs`, `fallbackLng`, namespaces, and interpolation/plural rules stay in i18next.
- next-i18next adds App Router proxy/route handling: locale-in-path by default, plus hide-default-locale, no-locale-path (cookie), internal-locale mode, and translated paths; its `createProxy()` handles detection/routing and server `getT()`/client `useT()` cover copy. Its URL rules are provided by next-i18next/framework config, not by i18next itself.
- Adapter mapping: copy-only integrations use i18next's language as explicit `locale` and a resolver that either includes locale in Page ids (cookie-only) or strips it for shared content. URL localization/link generation must come from the framework/next-i18next route helper; i18next's language detector alone must not determine Page ids. Exclude `/_raurus` and content API paths from the next-i18next proxy/locale configuration, and prefix `getPathname`-style results with Next `basePath` where needed.

#### TanStack Router / Start (with Paraglide or own locale routes)

- TanStack Router has first-class optional locale path params (`/{-$locale}/about`), bidirectional `rewrite.input`/`rewrite.output`, and `location.publicHref` for the browser-facing URL. `basepath` composes as an outer rewrite (stripped first on input, added last on output).
- For Paraglide, use `deLocalizeUrl`/`localizeUrl` in `rewrite`; for manual locale routing, implement locale parsing/formatting in the same helpers. Server route matching uses the same rewrite config and serializes `publicHref` for hydration.
- Adapter mapping: `resolvePageId` consumes `publicHref` (basePath-aware browser URL) or de-localized path + locale, not internal `location.pathname`; `resolveHref` uses router's output URL/localize helper. UI copy can come from Paraglide, i18next, or another translator; Start request middleware can establish request locale context for SSR.
- TanStack Start's `getRequestUrl()` returns the incoming request URL, while client `useLocation().pathname` is the post-rewrite internal URL. With i18n rewrites, the adapter must resolve both through the shared contract from public URL/rewrite, never compare raw pathnames directly.

## Recommended interface shape

> **Adopted scope (2026-12-29; updated 2026-12-30):** item 1 (`RaurusPagePaths`, shipped in `@raurus/core/page-paths`), optional `viewSiteHref` config, and separate i18n library adapters `@raurus/paraglide`, `@raurus/next-intl`, and `@raurus/i18next` shipped. Item 2 (`RaurusTranslator`) was dropped because Raurus interface copy is English-only; i18n/framework adapter packages stay separate from Raurus core packages and focus on Page path locale policies plus app content/navigation localization.

Rather than a single library adapter that owns detection, routing, and copy, keep two composable pieces plus optional adapters:

1. **`RaurusPagePaths`** (above): pure identity/URL mapping. Create it once in shared app config. Pass it to server snapshot helpers, framework providers, React/Vue hooks, Browser hooks/controllers, and Admin link config. Default factory preserves current pathname ids. Provide helper factories/recipes, not framework imports in core, for:
   - locale-qualified canonical route ids with locale-aware `resolveHref`;
   - shared-locale Page ids;
   - alias/canonical rewrite maps;
   - `basePath` stripping/addition.
2. **`RaurusTranslator`** (above): locale-bound UI copy lookup. Pass it with `locale` to Provider, framework page hooks, Browser adapters, and Admin configuration. Provide `raurus.*` key constants/types and English fallbacks; adapters are thin wrappers around the app library's `t`.
3. **Framework adapter options**:
   - server loaders accept explicit `{ locale, pagePaths }` (or pre-resolved `pageId`) and capture public URL before i18n rewrites;
   - client providers accept `locale`/translator and either a resolver + current pathname or pre-resolved Page id, plus the same snapshot stale check;
   - snapshot result includes resolved `pageId` and optional `locale`;
   - Admin config accepts localized copy translator and `viewSiteHref`/resolved home link.

This keeps the core Page path module free of `fetch`, i18n libraries, and framework router imports; keeps `@raurus/server` framework/DOM-agnostic by importing only `@raurus/core/page-paths`; and lets framework bindings and Browser adapters consume the same Page path contract.

## Open questions for an ADR

1. What is the default content-locale policy for localized routes: locale-qualified Pages (recommended) or shared Pages with opt-in per-locale content?
2. Should canonical locale-qualified ids use canonical internal routes (`/de/about`) or normalized localized public paths (`/de/über-uns`)? Internals survive translated URL changes but need a reliable reverse mapping for dynamic `pathnames`; localized public paths are directly observable everywhere but change if a URL is renamed.
3. Is `resolveHref` required, or optional until Page management/admin page links need it? How should `View site` choose a locale when the owner is editing a non-current locale Page?
4. How are existing SQL/Mongo Draft/Published rows, asset `pageId` metadata, and Browser IndexedDB Page/asset records migrated if a deployment changes `basePath`, locale qualification, or alias mapping? Should old pathname ids remain accepted as aliases?
5. How should Admin UI locale be selected (configured single locale, owner preference, request/cookie locale), and how are Dashboard client messages delivered without adding an i18n dependency to the bundled script?
6. Should Page id length stay capped at 255, or should long catch-all URLs be supported via another storage key encoding while preserving path-like ids?
7. Is RTL/`dir` and localized layout handled entirely by app CSS/document attributes, or does Raurus need dir-aware Drawer/shadow-DOM defaults?
8. How should locale switching with dirty Draft edits behave across frameworks that do full document navigation (flush/beforeunload) versus client navigation blockers (TanStack Start)?
9. What are the test/acceptance targets for parity: same resolved id on server/client for rewrites, translated paths, basePath, optional catch-alls, `%2F`, malformed escapes, locale-only cookie routes, shared vs per-locale content, Admin route exclusion, and Browser reload isolation?

## References

Primary external sources accessed 2026-12-28:

- Next.js Internationalization guide (locale detection in Proxy, `[lang]` routes, `generateStaticParams`, dictionary localization): <https://nextjs.org/docs/app/guides/internationalization>
- Next.js `usePathname` reference (rewrite hydration caveat, return values): <https://nextjs.org/docs/app/api-reference/functions/use-pathname>
- Next.js `rewrites` config reference (URL proxy masking, `beforeFiles`/`afterFiles` order, `basePath` interaction, `has`/`missing`): <https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites>
- Next.js `basePath` reference (`Link` prefixing, build-time value): <https://nextjs.org/docs/app/api-reference/config/next-config-js/basePath>
- Next.js `proxy` reference (execution order, matcher negative lookahead, request headers with `NextResponse.next`, rewrite behavior): <https://nextjs.org/docs/app/api-reference/file-conventions/proxy>
- Next.js issue/commit on `usePathname` and `basePath` hydration mismatch: <https://github.com/vercel/next.js/issues/46562>, <https://github.com/sebmarkbage/next.js/commit/1df2686bc9964f1a86c444701fa5cbf178669833>
- next-intl routing configuration (`defineRouting`, `localePrefix`, `pathnames`, `domains`, `localeDetection`, `basePath`, `trailingSlash`): <https://next-intl.dev/docs/routing/configuration>
- next-intl proxy/middleware (locale priority, matcher, composing other middleware, additional rewrites, static export limits): <https://next-intl.dev/docs/routing/middleware>
- next-intl navigation APIs (`Link`, `useRouter`, `usePathname` template/locale behavior, `getPathname` basePath note): <https://next-intl.dev/docs/routing/navigation>
- Paraglide JS i18n routing (`urlPatterns`, locale prefixing, translated paths, domains, `basePath`, exclusions, redirects): <https://paraglidejs.com/en/i18n-routing>
- Paraglide JS strategy (`strategy` order, server-visible strategies, `routeStrategies` exclude): <https://paraglidejs.com/en/strategy>
- Paraglide JS middleware (`paraglideMiddleware`, de-localization, `routeStrategies` exclude, TanStack Start warning): <https://paraglidejs.com/en/middleware>
- Paraglide JS runtime (`localizeHref`/`deLocalizeHref`, `localizeUrl`/`deLocalizeUrl`): <https://paraglidejs.com/en/runtime>
- TanStack Router Internationalization guide (optional locale params, Paraglide integration, Start server middleware): <https://tanstack.com/router/latest/docs/guide/internationalization-i18n>
- TanStack Router URL Rewrites guide (`rewrite.input`/`output`, `location.publicHref`, composed rewrites, basepath order, server behavior): <https://tanstack.com/router/latest/docs/guide/url-rewrites>
- TanStack Router path params / optional params docs: <https://tanstack.com/router/latest/docs/guide/path-params>
- TanStack Start installed server core (`getRequestUrl` clones incoming `event.requestUrl`): `node_modules/.pnpm/@tanstack+start-server-core@1.169.46/node_modules/@tanstack/start-server-core/src/internal-request-response.ts`
- i18next introduction and plugins/utils (language detector packages, backends, no built-in URL routing): <https://www.i18next.com/overview/plugins-and-utils>
- i18next configuration options (`lng`, `fallbackLng`, `supportedLngs`, namespaces, resources, detection): <https://www.i18next.com/overview/configuration-options>
- next-i18next App Router introduction (locale-in-path, hide default, cookie-only, internal locale, translated paths, `createProxy()`): <https://www.i18next.com/next>

Repository evidence:

- Page normalization: `packages/core/src/util/page-paths.ts`, `packages/server/src/page-id.ts`, `packages/react/src/hooks/use-pathname.ts`, `packages/vue/src/hooks/use-pathname.ts`, `packages/browser/src/page-id.ts`, and their tests.
- Storage/API identity: `packages/server/src/router.ts`, `packages/server/src/raurus.ts`, `packages/server/src/placeholders/index.ts`, `packages/react/src/hooks/use-raurus-page.ts`, `packages/browser/src/session/browser-raurus-controller.ts`.
- Framework pathname wiring: `packages/vinext/src/server.ts`, `packages/vinext/src/index.tsx`, `packages/tstart-react/src/server.ts`, `packages/tstart-react/src/index.tsx`.
- Browser bindings: `packages/browser-react/src/hooks/use-raurus-browser.ts`, `packages/browser-vue/src/hooks/use-raurus-browser.ts`, `packages/browser/src/session/connect-browser-raurus.ts`.
- Admin links/copy: `packages/server/src/auth/dashboard-client.tsx`, `packages/core/src/ui/raurus/slots/drawer.ts`, `packages/core/src/ui/raurus/slots/launcher.ts`, `packages/core/src/ui/raurus/constants.ts`.
