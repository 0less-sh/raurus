# @raurus/i18next

i18next adapter for Raurus Page paths and locale policies. It derives Raurus's pure `RaurusPagePaths` contract from an initialized i18next instance so apps can install this adapter without declaring or importing `@raurus/core` directly.

Raurus's own interface copy remains English-only. i18next owns language detection, resources, namespaces, interpolation/plurals, and content translation; the app or framework owns URL routing, redirects, and route translation helpers. This adapter only derives supported locales/default locale/current language and maps them to canonical Page ids and hrefs.

## Install

```sh
pnpm add @raurus/i18next
```

`i18next` is a peer dependency.

## Usage

```ts
import { createI18nextRaurusPagePaths } from "@raurus/i18next";

export const pagePaths = createI18nextRaurusPagePaths({
    i18n, // initialized i18next instance
    localePrefix: "as-needed", // optional: "always" (default), "as-needed", or "never"
});
```

By default supported locales come from `i18n.options.supportedLngs` without `cimode` (falling back to stored resources/active `i18n.languages`), and the default locale comes from `fallbackLng` → `lng` → current language. Pass explicit `locales` / `defaultLocale` overrides when i18next does not encode those choices. The current locale is read from the instance (`resolvedLanguage`, `languages`, `language`) when `resolveHref` omits a target locale.

Because i18next itself does not define URL locale routing, optional `deLocalizePath` / `localizePath` callbacks can delegate path spelling translation (for example to next-i18next or a framework route helper) after locale-prefix removal and before locale-prefix addition. The adapter owns the public locale prefix style; the callbacks return paths without locale prefixes.

## API

- `createI18nextRaurusPagePaths(options)` — locale-qualified Page ids with optional locale prefixes and path hooks.
- `createSharedLocaleI18nextRaurusPagePaths(options)` — locale-stripped Page ids shared across i18next languages.
- `createCookieLocaleI18nextRaurusPagePaths(options)` — locale-qualified Page ids forced to unlocalized public URLs for cookie-only localization.
- Options: `i18n`, optional `locales` / `defaultLocale` / `localePrefix` / `deLocalizePath` / `localizePath`, plus Raurus `basePath` and `rewrites`.
- Re-exports `RaurusPagePaths` and related contract option types from `@raurus/core/page-paths` for app typing.

## Scripts

- `pnpm --filter @raurus/i18next build` — build the package with `vp pack`.
- `pnpm --filter @raurus/i18next test` — build `@raurus/core` and run Node unit tests.
- `pnpm --filter @raurus/i18next typecheck` — build `@raurus/core` and check types.
