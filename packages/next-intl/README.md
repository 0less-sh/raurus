# @raurus/next-intl

next-intl i18n adapter for Raurus Page paths and locale policies. It derives Raurus's pure `RaurusPagePaths` contract from a next-intl routing config so apps can install this adapter without declaring or importing `@raurus/core` directly.

Raurus's own interface copy remains English-only. next-intl owns middleware/proxy locale detection, cookies, redirects, message loading, and app navigation; this adapter maps paths and locales to canonical Page ids and localized hrefs.

## Install

```sh
pnpm add @raurus/next-intl
```

`next-intl` is a peer dependency.

## Usage

```ts
import { createNextIntlRaurusPagePaths } from "@raurus/next-intl";

import { routing } from "./i18n/routing";

export const pagePaths = createNextIntlRaurusPagePaths({ routing });
```

`routing` is the config passed to next-intl's `defineRouting` (`locales`, `defaultLocale`, `localePrefix`, and optional localized `pathnames`). Pass `pagePaths` and the app-resolved locale (`useLocale()` / route `params.locale`) to Raurus providers, hooks, server loaders, Browser editing, or `connectBrowserRaurus`.

The adapter reads next-intl's path-based routing config:

- `localePrefix`: `"always"`, `"as-needed"`, `"never"`, or `{ mode, prefixes }` custom locale prefixes.
- `pathnames`: static and dynamic templates (`/blog/[slug]`), catch-all (`/docs/[...slug]`), and optional catch-all (`/docs/[[...slug]]`) localized path spelling maps in both directions. Page ids remain canonical routes (`/de/blog/hello-world`) while hrefs use next-intl's localized pathnames (`/de/neuigkeiten/hello-world`).
- Optional `getLocale` fallback plus Raurus `basePath` and `rewrites`.

Domain-based locale selection remains app/proxy-owned and is not inferred from pathnames; pass the resolved locale and browser-facing pathname into Raurus. The adapter does not run next-intl middleware, detect locales, redirect, or translate app content.

## API

- `createNextIntlRaurusPagePaths(options)` — locale-qualified Page ids with localized hrefs (recommended default for translated content).
- `createSharedLocaleNextIntlRaurusPagePaths(options)` — locale-stripped Page ids shared across locales while hrefs stay localized.
- `createCookieLocaleNextIntlRaurusPagePaths(options)` — locale-qualified Page ids forced to unlocalized URLs for `localePrefix: "never"` cookie-only routing.
- Re-exports `RaurusPagePaths` and related contract option types from `@raurus/core/page-paths` for app typing.

## Scripts

- `pnpm --filter @raurus/next-intl build` — build the package with `vp pack`.
- `pnpm --filter @raurus/next-intl test` — build `@raurus/core` and run Node unit tests.
- `pnpm --filter @raurus/next-intl typecheck` — build `@raurus/core` and check types.
