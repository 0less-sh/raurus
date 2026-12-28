# @raurus/shared

Shared framework-agnostic contracts for Raurus Page paths and UI copy i18n.

## Page paths

```ts
import {
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
} from "@raurus/shared";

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

The contract is `resolvePageId({ pathname, locale? })` and `resolveHref({ pageId, locale? })`. Use `createLocaleQualifiedRaurusPagePaths` for independent per-locale **Pages**, `createSharedLocaleRaurusPagePaths` for one shared **Page** across locale URLs, and `createCookieLocaleRaurusPagePaths` when locales are cookie-only with no locale URL segment. Raurus never detects locale or redirects; pass the locale resolved by your framework/i18n runtime. Query strings and hashes are excluded from Page identity, `basePath` is stripped from ids and added back by `resolveHref`, and `adminPath`/`path` remain fixed, unlocalized routes.

## Raurus UI copy

```ts
import {
    createRaurusTranslator,
    RAURUS_MESSAGE_KEY_ENUM,
} from "@raurus/shared";

const translator = createRaurusTranslator({
    [RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE]: "Seite bearbeiten",
});
```

Message keys are stable `raurus.*` strings with English fallbacks (`RAURUS_MESSAGES_EN`). Bind the translator to your i18n library and locale and pass it with `locale` to Provider, React hooks, Browser editing, or the server Admin options; see [ADR-0010](../../docs/adr/0010-dynamic-paths-and-i18n.md).

`normalizePageId(pathname)` exposes the shared normalization rule; every Raurus package delegates to it.
