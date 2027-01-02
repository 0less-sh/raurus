# @raurus/browser-react

React 19 Browser editing bindings for Raurus over `@raurus/browser` and `@raurus/react`. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md). Package boundaries are recorded in [ADR-0009](../../docs/adr/0009-separate-browser-framework-adapters.md).

## Layout

- `src/index.ts` — `"use client"` entry; exports `useRaurusBrowser`, `RaurusBrowserProvider`, `UseRaurusBrowserOptions`, `UseRaurusBrowserResult`, `BrowserRaurusProviderProps`, and `RaurusBrowserProviderProps`.
- `src/hooks/use-raurus-browser.ts` — `useRaurusBrowser` is a thin React reactive wrapper over `createBrowserRaurusBinding` from `@raurus/browser`: subscribes to binding snapshots, syncs `usePathname()` plus options (explicit `pageId` or `pagePaths`/`locale`), forwards the latest `onError`, disposes on unmount, and returns `ready`, `placeholders`, `providerProps`, `providerKey`, `saveStatus`/`hasUnpublishedDraft`/`publishable`, `flush`, and `clear`. Controller lifecycle, defaults, Page resolution, clear generation, and error normalization live in the shared binding rather than React. Pass `providerKey` as `RaurusProvider`'s `key` so `clear()` remounts Provider children and restores authored React JSX instead of only core's captured defaults; `RaurusBrowserProvider` wires this key internally. Browser capability/copy defaults come from `@raurus/browser` (`canEdit: true`, `hasAdminSurface: false`, browser Drawer hint); errors go to `onError` or `console.error` and never drop dirty state.
- `src/components/raurus-browser-provider.tsx` — `RaurusBrowserProvider` uses `useRaurusBrowser` and renders `RaurusProvider` from `@raurus/react` with `providerProps` once Browser content is ready (showing `fallback` while loading); use `useRaurusBrowser` directly when you need `clear()` or `flush()` outside the Provider.
- `src/**/*.test.tsx` — Chromium browser tests for hook lifecycle/options/StrictMode/errors/clear, custom `pagePaths`/`locale` Page resolution, and Provider browser editing flows over IndexedDB.

## Behavior and Standards

- This package is the opt-in React composition layer between `@raurus/react` and `@raurus/browser`; `@raurus/browser-vue` is its Vue counterpart. Keep framework packages free of Browser editing and `@raurus/browser` free of framework imports; follow the separate-adapter pattern (ADR-0009). Do not import `@raurus/browser` into `@raurus/core` or `@raurus/react`.
- Do not duplicate browser editing persistence or binding logic here: `useRaurusBrowser`/`RaurusBrowserProvider` subscribe to `createBrowserRaurusBinding` from `@raurus/browser` and pass `BrowserRaurusProviderProps` to `RaurusProvider`; keep React subscription/cleanup StrictMode-safe and route errors through the binding’s latest `onError`/saveStatus without dropping dirty edits.
- Components use hooks, so entry modules keep `"use client"` for React Server Components.
- Browser editing has no **Owner** or **Admin surface**: `canEdit` defaults to true, `hasAdminSurface` defaults to false, and docs/examples must call out per-origin/per-browser scope and eviction risk.
- Build config is the `pack` block in `vite.config.ts`: entry `src/index.ts`, declarations, and React/UI SDK/core/browser/react kept external. The pack disables Rolldown's `moduleLevelDirective` check because the bundled entry preserves `"use client"`. TypeScript paths and Vite `tsconfigPaths` resolve `@raurus/react` and `@raurus/core` to source for tests/typechecking; the Vitest `test.alias` resolves `@raurus/browser` to source so browser tests need no workspace builds and do not restore `@raurus/browser`/`@raurus/core` `dist/` concurrently with other package tests. `typecheck` still builds `@raurus/core` and `@raurus/browser` because `tsc` resolves `@raurus/browser` through its emitted declarations.

## Testing

- `pnpm --filter @raurus/browser-react test` runs Chromium browser tests with `@raurus/react`, `@raurus/core`, and `@raurus/browser` resolved from source (no workspace build step).
- `pnpm --filter @raurus/browser-react typecheck` builds `@raurus/core` and `@raurus/browser` then runs `tsc --noEmit`; `pnpm --filter @raurus/browser-react build` runs `vp pack`. Root `pnpm check` covers formatting/lint/type checks.
- Browser tests use unique IndexedDB database names and close/delete them after each test; keep React StrictMode and controller cleanup deterministic when adding cases.
