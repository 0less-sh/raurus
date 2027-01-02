# @raurus/browser-vue

Vue 3 Browser editing bindings for Raurus over `@raurus/browser` and `@raurus/vue`. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md). Package boundaries are recorded in [ADR-0009](../../docs/adr/0009-separate-browser-framework-adapters.md).

## Layout

- `src/index.ts` — exports `useRaurusBrowser`, `RaurusBrowserProvider`, and their option/result/provider types.
- `src/hooks/use-raurus-browser.ts` — `useRaurusBrowser` is a thin Vue reactive wrapper over `createBrowserRaurusBinding` from `@raurus/browser`: watches `usePathname()` plus options (explicit `pageId` or `pagePaths`/`locale`), syncs the binding, applies snapshot changes to reactive refs, disposes on scope disposal, and returns refs for `ready`, `placeholders`, `providerProps`, `providerKey`, state, plus `flush` and `clear`. Controller lifecycle, defaults, Page resolution, clear generation, and error normalization live in the shared binding.
- `src/components/raurus-browser-provider.ts` — `RaurusBrowserProvider` uses `useRaurusBrowser`, renders `RaurusProvider` with `providerProps` once ready, and shows `fallback` otherwise.
- `src/**/*.test.ts` — Chromium browser tests for hook lifecycle/options/custom Page paths/errors/clear and Provider browser editing flows over IndexedDB.

## Behavior and Standards

- Wrap only `createBrowserRaurusBinding` and pass `BrowserRaurusProviderProps` to `@raurus/vue`; do not duplicate binding, IndexedDB persistence, browser asset handling, or validation logic.
- Keep `@raurus/vue` free of Browser editing and `@raurus/browser` free of Vue.
- Vue tests resolve `@raurus/browser`, `@raurus/vue`, and `@raurus/core` from source via `vite.config.ts` aliases so they need no workspace builds; `typecheck` builds `@raurus/core`, `@raurus/browser`, and `@raurus/vue` because `vue-tsc` resolves their emitted declarations.
- Browser editing defaults `canEdit: true` and `hasAdminSurface: false`; docs and examples must state that content is per browser/origin and can be evicted.

## Testing

- `pnpm --filter @raurus/browser-vue test` runs Chromium browser tests.
- `pnpm --filter @raurus/browser-vue typecheck` runs `vue-tsc --noEmit` after building dependencies; `pnpm --filter @raurus/browser-vue build` runs `vp pack`.
