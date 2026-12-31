# @raurus/core

Core Raurus package: framework-agnostic visual editing Web Components plus shared framework runtime contracts/helpers, Page path/i18n locale contracts, browser pathname store, and theme helpers. Source is grouped under `src/ui/` (Web Components, primitive, placeholders, shared contracts, styles) and `src/util/` (pure `page-paths`, `pathname`, `dev`, and `theme` helpers).

- `@raurus/core` — browser entry that registers and exports the editing elements, `raurus` primitive helpers, types, user-facing constants, the Page path contracts, and theme helpers.
- `@raurus/core/page-paths` — pure, server-safe subpath exporting the Page path and identity contracts (`RaurusPagePaths`, `normalizePageId`, path-policy factories) without loading DOM, CSS, or UI SDK code.
- `@raurus/core/placeholders` — browser-safe Placeholder contract and validation subpath (`parsePlaceholderData`, `isSafePlaceholderUrl`, scheme/data-URL constants, equality/map/clone helpers, and Placeholder content types) without CSS, DOM, or UI SDK code.
- `@raurus/core/pathname` — browser pathname store (`getBrowserPathname`, `subscribePathname`) over `history.pushState`/`replaceState`, `popstate`, and `hashchange`, without loading CSS or UI SDK code.
- `@raurus/core/theme` — pure theme contract/helpers (`THEME_ENUM`, `THEMES`, `THEME_ATTRIBUTE`, `THEME_STORAGE_KEY`, read/write/apply helpers) without loading DOM, CSS, or UI SDK code.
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

## Theme

See [ADR-0011](../../docs/adr/0011-separate-raurus-ui-theme.md). Raurus UI theme is separate from the host app's theme. The Drawer options menu includes a `Theme: Light` / `Theme: Dark` switch (after the Dashboard link and Position switch) and the `@raurus/server` Admin Dashboard header includes a matching theme button. Both set `data-raurus-theme="light"` / `"dark"` on `document.documentElement`, persist the choice in `localStorage["raurus.theme"]`, sync storage changes from other tabs, and apply a stored preference when the provider or dashboard starts. The bundled stylesheet scopes Raurus dark styles under `data-raurus-theme="dark"` and the admin stylesheet uses `:root[data-raurus-theme="dark"]`; they never toggle the app's own `.dark` class or storage key. An absent `data-raurus-theme` attribute uses Raurus's light styles; render an initial `data-raurus-theme="dark"` attribute on `<html>` when dark should be the server-rendered default (as the examples do). Apps remain responsible for their own theme switcher (for example a `.dark` class plus app-owned storage), and `@raurus/server` implements the same Raurus theme contract locally so its test/build graph stays independent of core's built subpath.

Apps can share the Raurus theme contract through `@raurus/core/theme`:

```ts
import {
    applyDocumentTheme,
    getDocumentTheme,
    readStoredTheme,
    THEME_ATTRIBUTE,
    THEME_ENUM,
} from "@raurus/core/theme";

const storedTheme = readStoredTheme(window);
applyDocumentTheme(document, storedTheme ?? THEME_ENUM.DARK);
document.documentElement.getAttribute(THEME_ATTRIBUTE); // "dark" | "light"
getDocumentTheme(document); // "dark" | "light"
```

## Scope

Owners (`canEdit`) can also enter edit mode by double-clicking any editable element in view mode, matching the **Edit page** launcher (Drawer opens and editable highlights appear without selecting or starting to edit); anonymous viewers and double-clicks while already editing are ignored. Pressing Escape while edit mode is on exits edit mode through the same save-flush/close path as the Drawer close button: the Drawer hides, editing/selection clear, the launcher returns, and the owner stays signed in (`canEdit` remains true). If the Drawer options menu is open, Escape closes the menu first and a subsequent Escape exits edit mode. Raurus's own interface (Launcher, Drawer, Admin surface, Dashboard) is English-only; this package contains no UI copy catalog or translator. `@raurus/core/page-paths` and `@raurus/core/theme` keep server and framework adapters free of browser UI dependencies while `@raurus/core` also renders the Web Components.
