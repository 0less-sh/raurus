# @raurus/paraglide

Paraglide JS i18n adapter for Raurus Page paths and locale policies. It derives Raurus's pure `RaurusPagePaths` contract from a generated Paraglide runtime so apps can install this adapter without declaring or importing `@raurus/core` directly.

Raurus's own interface copy remains English-only. Paraglide owns locale detection, redirects, and translated app content/navigation; this adapter only maps public paths and locales to canonical Page ids and localized hrefs.

## Install

```sh
pnpm add @raurus/paraglide
```

`@inlang/paraglide-js` is a peer dependency; the example apps already declare it as a devDependency for compile-time message generation.

## Usage

```ts
import { createParaglideRaurusPagePaths } from "@raurus/paraglide";

import {
    baseLocale,
    deLocalizeUrl,
    getLocale,
    localizeUrl,
    locales,
} from "./paraglide/runtime.js";

export const pagePaths = createParaglideRaurusPagePaths({
    locales,
    defaultLocale: baseLocale,
    deLocalizeUrl,
    localizeUrl,
    getLocale, // optional fallback when resolveHref omits a locale
});
```

Pass `pagePaths` and the app-resolved locale (`getLocale()`) to `RaurusStartProvider` / `RaurusVinextProvider` / `RaurusPageProvider`, `useRaurusPage`, `useRaurusBrowser`, or `connectBrowserRaurus`. `resolvePageId` uses the generated `deLocalizeUrl` helper to map localized public paths (including translated/dynamic paths) to canonical routes, then qualifies Page ids by locale (`/en/about`, `/de/about`). `resolveHref` uses `localizeUrl` to produce localized public paths.

## API

- `createParaglideRaurusPagePaths(options)` — locale-qualified Page ids with localized hrefs (recommended default for translated content).
- `createSharedLocaleParaglideRaurusPagePaths(options)` — locale-stripped Page ids shared across locales while hrefs stay localized.
- `createCookieLocaleParaglideRaurusPagePaths(options)` — locale-qualified Page ids for cookie-only localization where public URLs carry no locale segment.
- Options: `locales`, `defaultLocale`, `deLocalizeUrl`, `localizeUrl`, optional `getLocale` / `origin`, plus Raurus `basePath` and `rewrites`.
- Re-exports `RaurusPagePaths` and related contract option types from `@raurus/core/page-paths` for app typing.

Paraglide's compiled `urlPatterns` remain the source of truth for public path localization; Raurus never detects locales, issues redirects, or transforms stored link Placeholder values. Empty `Page` ids or unsupported target locales resolve to `null` from `resolveHref`.

## Scripts

- `pnpm --filter @raurus/paraglide build` — build the package with `vp pack`.
- `pnpm --filter @raurus/paraglide test` — build `@raurus/core` and run Node unit tests.
- `pnpm --filter @raurus/paraglide typecheck` — build `@raurus/core` and check types.
