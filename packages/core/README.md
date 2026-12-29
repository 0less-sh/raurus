# @raurus/core

Core Raurus package: framework-agnostic visual editing Web Components plus pure Page path and i18n locale contracts. Source is grouped under `src/ui/` (Web Components, primitive, placeholders, styles) and `src/util/` (pure Page path contracts).

- `@raurus/core` — browser entry that registers and exports the editing elements, `raurus` primitive helpers, types, user-facing constants, and the Page path contracts.
- `@raurus/core/page-paths` — pure, server-safe subpath exporting the Page path and identity contracts (`RaurusPagePaths`, `normalizePageId`, path-policy factories) without loading DOM, CSS, or UI SDK code.
- `@raurus/core/style.css` — bundled core stylesheet.

## Page paths

```ts
import {
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
} from "@raurus/core/page-paths";

const pagePaths = createRaurusPagePaths({
    basePath: "/docs",
    rewrites: { "/legacy-about": "/about" },
});

pagePaths.resolvePageId({ pathname: "/docs/legacy-about/" }); // "/about"
pagePaths.resolveHref({ pageId: "/about" }); // "/docs/about"

const localizedPaths = createLocaleQualifiedRaurusPagePaths({
    basePath: "/docs",
    locales: ["en", "de"],
    defaultLocale: "en",
    localePrefix: "as-needed",
    deLocalizePath: (pathname) => pathname, // optional translation hook
    localizePath: (pathname) => pathname,
});

localizedPaths.resolvePageId({
    pathname: "/docs/de/ueber-uns",
    locale: "de",
}); // "/de/ueber-uns" or canonical path after deLocalizePath
localizedPaths.resolveHref({ pageId: "/de/about", locale: "de" });
```

The contract is `resolvePageId({ pathname, locale? })` and `resolveHref({ pageId, locale? })`. Use `createLocaleQualifiedRaurusPagePaths` for independent per-locale **Pages**, `createSharedLocaleRaurusPagePaths` for one shared **Page** across locale URLs, and `createCookieLocaleRaurusPagePaths` when locales are cookie-only with no locale URL segment. Raurus never detects locale or redirects; pass the locale resolved by your framework/i18n runtime. Query strings and hashes are excluded from Page identity, `basePath` is stripped from ids and added back by `resolveHref`, and `adminPath`/`path` remain fixed, unlocalized routes. Locale-policy factories accept library-agnostic `deLocalizePath`/`localizePath` callbacks. Separate adapter packages (`@raurus/paraglide`, `@raurus/next-intl`, `@raurus/i18next`) build on those hooks with their libraries' locale/routing helpers, so apps install the adapter package for their i18n library without declaring or importing `@raurus/core` directly.

`normalizePageId(pathname)` exposes the shared normalization rule; every Raurus package delegates to it.

## Scope

Raurus's own interface (Launcher, Drawer, Admin surface, Dashboard) is English-only; this package contains no UI copy catalog or translator. `@raurus/core/page-paths` keeps server and framework adapters free of browser UI dependencies while `@raurus/core` also renders the Web Components.
