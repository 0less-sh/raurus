---
"@raurus/paraglide": minor
"@raurus/next-intl": minor
"@raurus/i18next": minor
---

Add separate i18n library adapter packages built on `@raurus/core/page-paths`:

- `@raurus/paraglide`: `createParaglideRaurusPagePaths`, `createSharedLocaleParaglideRaurusPagePaths`, and `createCookieLocaleParaglideRaurusPagePaths` accept generated Paraglide `deLocalizeUrl`/`localizeUrl`/`locales`/`baseLocale` (optional `getLocale`/`origin`) to build locale-qualified/shared/cookie Page ids and localized hrefs from compiled `urlPatterns`.
- `@raurus/next-intl`: `createNextIntlRaurusPagePaths`, `createSharedLocaleNextIntlRaurusPagePaths`, and `createCookieLocaleNextIntlRaurusPagePaths` accept next-intl `defineRouting` config, supporting `always`/`as-needed`/`never` prefixes, custom `localePrefix.prefixes`, and localized `pathnames` (static, dynamic, catch-all, and optional catch-all templates) in both directions without importing next-intl middleware/runtime.
- `@raurus/i18next`: `createI18nextRaurusPagePaths`, `createSharedLocaleI18nextRaurusPagePaths`, and `createCookieLocaleI18nextRaurusPagePaths` derive supported locales/default locale/current language from an initialized i18next instance (`supportedLngs`, stored resources, `fallbackLng`, `lng`, active languages) with explicit `locales`/`defaultLocale` overrides, support `always`/`as-needed`/`never` prefixes, and accept optional framework path-translation hooks.
- Each adapter package depends on `@raurus/core` and imports only the pure `@raurus/core/page-paths` subpath, re-exports `RaurusPagePaths` and contract option types, and keeps Raurus interface copy English-only. Apps install/import the adapter for their i18n library without declaring or importing `@raurus/core` directly; examples `tstart`/`tstart-cf` now use `@raurus/paraglide` and `vinext` uses `@raurus/next-intl` instead of direct `@raurus/core/page-paths` imports. App middleware, locale detection, redirects, and content/navigation translation remain app-owned; domain-based next-intl locale selection is not inferred.
