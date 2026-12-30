# @raurus/i18next

i18next adapter for Raurus Page paths, built on the pure `@raurus/core/page-paths` subpath. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md); decisions and rationale live in [ADR-0010](../../docs/adr/0010-dynamic-paths-and-i18n.md).

## Peer dependencies

- `i18next` is a peer dependency; it is also listed in `devDependencies` for local typecheck, tests, and builds.
- `@raurus/core` is a regular package dependency so apps install only `@raurus/i18next` (and their other Raurus runtime packages) without declaring `@raurus/core` explicitly. Keep `@raurus/core/page-paths` external in the pack (`neverBundle`).

## Layout

- `src/index.ts` — pure adapter factories: `createI18nextRaurusPagePaths` (locale-qualified), `createSharedLocaleI18nextRaurusPagePaths`, and `createCookieLocaleI18nextRaurusPagePaths`; re-exports `@raurus/core/page-paths` contract types. Derives supported locales from explicit `locales`, `i18n.options.supportedLngs` (minus `cimode`), `i18n.store.data` keys, or active languages; derives default locale from explicit `defaultLocale`, `fallbackLng`, `lng`, or current language; reads current locale dynamically from the instance for `resolveHref` fallback. Only `import type` from `i18next` is used (erased at runtime).
- `src/index.test.ts` — node tests using real `createInstance()`/`init()` i18next instances to cover fallback/supportedLngs derivation, `always`/`as-needed`/`never` prefixes, path translation hooks, shared/cookie policies, explicit `locales`/`defaultLocale` overrides with `supportedLngs: false`, `basePath`, and unsupported target locales.
- `README.md` — install and API usage.

## Behavior

- Keep this package pure and isomorphic: imports only `@raurus/core/page-paths` and `import type` from `i18next`; no DOM, Node-only, fetch, framework, or i18next runtime code is bundled. Config/current language comes from the passed instance at call time.
- Raurus interface copy stays English-only; no translator, message catalog, locale detection, redirects, or locale-specific chrome belongs here. i18next language detection, resources, namespaces, and app content remain app-owned; URL routing/redirects and framework route helpers remain app/framework-owned.
- Locale-prefix modes: `"always"` (default) prefixes every locale; `"as-needed"` omits default locale; `"never"` emits no prefix (cookie factory forces this behavior). Prefixes strip/add on core-normalized path boundaries; `basePath` handling and Page id joining delegate to core helpers (`joinLocalePageId`, `normalizePageId`), not duplicated normalization.
- Optional `deLocalizePath`/`localizePath` hooks receive the stripped prefix-free pathname and resolved locale, and return a pathname without a locale prefix so the adapter can apply the prefix consistently.

## Testing

- `pnpm --filter @raurus/i18next test` builds `@raurus/core`, then runs `vp test run` (Node unit tests).
- `pnpm --filter @raurus/i18next typecheck` builds `@raurus/core` then runs `tsc --noEmit`.
- `pnpm --filter @raurus/i18next build` runs `vp pack`. Root `pnpm check` covers formatting, lint, and types.
