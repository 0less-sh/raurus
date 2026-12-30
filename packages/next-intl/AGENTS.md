# @raurus/next-intl

next-intl adapter for Raurus Page paths, built on the pure `@raurus/core/page-paths` subpath. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md); decisions and rationale live in [ADR-0010](../../docs/adr/0010-dynamic-paths-and-i18n.md).

## Peer dependencies

- `next-intl` is a peer dependency; it is also listed in `devDependencies` for local typecheck, tests, and builds.
- `@raurus/core` is a regular package dependency so apps install only `@raurus/next-intl` (and their other Raurus runtime packages) without declaring `@raurus/core` explicitly. Keep `@raurus/core/page-paths` external in the pack (`neverBundle`).

## Layout

- `src/index.ts` — pure adapter factories: `createNextIntlRaurusPagePaths` (locale-qualified), `createSharedLocaleNextIntlRaurusPagePaths`, and `createCookieLocaleNextIntlRaurusPagePaths`; re-exports `@raurus/core/page-paths` contract types. Reads routing config from `defineRouting`-shaped objects (`locales`, `defaultLocale`, `localePrefix` string/object with custom `prefixes`, and `pathnames`), normalizes locale prefixes, maps localized pathnames both ways, and delegates normalized policy hooks to core. It does not import next-intl runtime code or middleware.
- `src/template.ts` — pure route-template compiler/matcher/renderer for static, `[param]`, `[...catchAll]`, `[[...optionalCatchAll]]`, and inline segment tokens; parameter extraction and locale-specific rendering follow next-intl pathname semantics.
- `src/index.test.ts` — node tests using real `next-intl/routing` `defineRouting` config plus structural config cases for prefix modes, custom prefixes, static/dynamic/optional catch-all pathnames, `basePath`, locale-qualified/shared/cookie policies, and unsupported target locales.
- `README.md` — install and API usage.

## Behavior

- Keep this package pure and isomorphic: imports only `@raurus/core/page-paths` plus local pure helpers; no DOM, Node-only, fetch, framework, or next-intl runtime imports. Routing config is passed in as data so server/client/Browser editing resolve the same Page id.
- Raurus interface copy stays English-only; no translator, message catalog, locale detection, redirects, or locale-specific chrome belongs here. next-intl middleware/proxy and app navigation remain app-owned.
- `localePrefix.mode` rules: `"always"` prefixes every locale with its custom/default prefix; `"as-needed"` omits the prefix for `defaultLocale`; `"never"` emits no prefix (cookie variant forces this). Prefixes strip/add on path boundaries after core removes `basePath`.
- `pathnames` keys are canonical internal route templates; Page ids are concrete canonical paths (`/${locale}${internalPath}`), and localized public templated paths are mapped back/forth with params. Keep static segments preferred over dynamic, catch-all, and optional catch-all templates.
- Domain-based next-intl routing is not inferred from pathnames; app/proxy resolves locale and passes it explicitly.

## Testing

- `pnpm --filter @raurus/next-intl test` builds `@raurus/core`, then runs `vp test run` (Node unit tests).
- `pnpm --filter @raurus/next-intl typecheck` builds `@raurus/core` then runs `tsc --noEmit`.
- `pnpm --filter @raurus/next-intl build` runs `vp pack`. Root `pnpm check` covers formatting, lint, and types.
