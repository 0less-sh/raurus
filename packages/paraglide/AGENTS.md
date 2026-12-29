# @raurus/paraglide

Paraglide JS adapter for Raurus Page paths, built on the pure `@raurus/core/page-paths` subpath. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md); decisions and rationale live in [ADR-0010](../../docs/adr/0010-dynamic-paths-and-i18n.md).

## Peer dependencies

- `@inlang/paraglide-js` is a peer dependency for hosts compiling Paraglide messages/runtime; it is also listed in `devDependencies` for local typecheck, tests, and builds.
- `@raurus/core` is a regular package dependency so apps install only `@raurus/paraglide` (and their other Raurus runtime packages) without declaring `@raurus/core` explicitly. Keep `@raurus/core/page-paths` external in the pack (`neverBundle`).

## Layout

- `src/index.ts` — pure adapter factory: `createParaglideRaurusPagePaths` (locale-qualified Pages), `createSharedLocaleParaglideRaurusPagePaths`, and `createCookieLocaleParaglideRaurusPagePaths`; re-exports `@raurus/core/page-paths` contract types. It accepts generated `deLocalizeUrl`/`localizeUrl` functions via options rather than importing generated app files, and wraps URL helpers around a configurable `origin` (default `http://raurus.local`). `getLocale`—or `defaultLocale`—supplies a fallback when `resolveHref` omits a locale.
- `src/index.test.ts` — node tests using simulated generated Paraglide URL helpers for localized dynamic routes, `basePath`, shared/cookie policies, and unsupported target locales.
- `README.md` — install and API usage.

## Behavior

- Keep this package pure and isomorphic: import only `@raurus/core/page-paths` and no framework, DOM-only, Node-only, or Paraglide runtime imports. The generated runtime is app-owned and passed in as callbacks.
- Raurus interface copy stays English-only; no translator, message catalog, locale detection, redirects, or locale-specific chrome belongs here. Paraglide's middleware/strategies and app route rewrites remain app-owned.
- Canonical Page ids are path-like: locale-qualified factories produce `/${locale}${deLocalizedPath}`; shared/cookie variants delegate to the matching core factories. `basePath` is stripped from ids and added back to hrefs by core; query/hash handling and normalization remain core-owned.
- Tests use real `vite-plus/test` APIs from `vite-plus/test` and run in the `node` environment.

## Testing

- `pnpm --filter @raurus/paraglide test` builds `@raurus/core`, then runs `vp test run` (Node unit tests).
- `pnpm --filter @raurus/paraglide typecheck` builds `@raurus/core` then runs `tsc --noEmit`.
- `pnpm --filter @raurus/paraglide build` runs `vp pack`. Root `pnpm check` covers formatting, lint, and types.
