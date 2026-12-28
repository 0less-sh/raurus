# @raurus/shared

Shared framework-agnostic contracts for Raurus Page paths and UI copy i18n. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md). Decisions and rationale live in [ADR-0010](../../docs/adr/0010-dynamic-paths-and-i18n.md).

## Layout

- `src/page-paths.ts` — `normalizePageId` (single Page identity normalization rule), basePath helpers (`normalizeBasePath`, `stripBasePath`, `withBasePath`), href/query helpers (`getRaurusPathname`, `stripRaurusQueryAndHash`), `RaurusPagePaths` contract and factories: `createRaurusPagePaths` (default concrete paths + `basePath`/`rewrites`), `createLocaleQualifiedRaurusPagePaths`, `createSharedLocaleRaurusPagePaths`, and `createCookieLocaleRaurusPagePaths`.
- `src/i18n.ts` — stable `raurus.*` `RAURUS_MESSAGE_KEY_ENUM`/`RAURUS_MESSAGE_KEYS`, `RaurusMessageKey`, `RaurusTranslator`, `RAURUS_MESSAGES_EN` English fallback catalog, `createRaurusTranslator`, `translateRaurusMessage`, interpolation, and `getRaurusDashboardMessages` for the Admin Dashboard shell.
- `src/index.ts` — public entry exporting both contract sets and types.
- `src/**/*.test.ts` — node tests covering path policies, basePath/rewrite handling, locale policies, translator fallback/overrides, and dashboard message extraction.

## Standards

- Keep this package pure and isomorphic: no framework imports, DOM/Node-only APIs, `fetch`, i18n libraries, or workspace dependencies. It must remain safe to bundle into server, browser, Web Component, and prebuilt Dashboard client code.
- `normalizePageId` is the single owner of trailing-slash/decode behavior; other packages delegate to it instead of duplicating path normalization. New path-policy helpers must preserve path-like Page ids and `%2F` boundaries.
- Message keys are versioned public compatibility surface under `raurus.*`; add keys and English defaults here before components consume them. Raurus must render translator output as text/attributes, never as HTML; Placeholder content and stored link values are not UI copy.
- Raurus does not detect locales, own redirects/cookies, import i18n runtimes, or normalize deployment `basePath` into Page ids; apps supply resolved locale and Paths contracts.

## Testing

- `pnpm --filter @raurus/shared test` runs node tests with `vp test run`.
- `pnpm --filter @raurus/shared typecheck` checks types and `pnpm --filter @raurus/shared build` runs `vp pack`. Root `pnpm check` covers formatting/lint/type checks.
