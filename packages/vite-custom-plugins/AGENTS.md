# @raurus/vite-custom-plugins

Private internal Vite build plugins used by Raurus packages and examples. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Publishing

- This package is `"private": true` and must never be published to npm or versioned by Changesets. It is consumed only through `workspace:*` devDependencies inside this repository.
- Consumers import the built `dist/index.js` from their `vite.config.ts`; `vite` stays external.

## Plugins

- `rawCssTextPlugin()` — resolves `.css?raw` imports during `vp pack` (which does not handle Vite asset queries) by reading the file synchronously and returning its contents as a string. Vite dev/build already handle `?raw`; `packages/server` uses it only in `pack.plugins`.
- `inlineBundlePlugin()` — intercepts imports ending in `?inline-bundle`, resolves the target entry, runs a nested Vite production IIFE build with `mode: "production"`, `process.env.NODE_ENV=production`, and `oxc.jsx.development: false` (so React's production JSX runtime, not `jsxDEV`, is used), and returns the bundled code as a default-exported string. `packages/server` uses it to embed the admin dashboard client bundle in its server output; it is registered both in top-level `plugins` (Vitest resolves the virtual import) and `pack.plugins` (`vp pack`). The plugin has `enforce: "pre"` so Vite's built-in resolver does not consume the query first.
- `vinextWarningFilterPlugin()` — adds a `build.rolldownOptions.onwarn` config hook that filters vinext's generated RSC `INEFFECTIVE_DYNAMIC_IMPORT` warnings and `MISSING_CODE_SPLITTING_GROUP_DEBUG_NAME` warnings. `examples/vinext/vite.config.ts` uses it.

- Plugin names, import query suffixes, virtual module prefixes, and vinext-generated module identifiers are local constants in each plugin module.

## Build

- `pnpm --filter @raurus/vite-custom-plugins build` runs `vp pack` (`fixedExtension: false`, node platform) to emit `dist/index.js` and `dist/index.d.ts`; `pnpm --filter @raurus/vite-custom-plugins typecheck` checks types.
- `pnpm --filter @raurus/vite-custom-plugins test` runs Node unit tests for raw CSS resolution/loading, inline IIFE bundling/cache/fallback resolution, and vinext warning filtering.
