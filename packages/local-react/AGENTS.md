# @raurus/local-react

React 19 Local editing bindings for Raurus over `@raurus/local` and `@raurus/react`. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md). Package boundaries are recorded in [ADR-0009](../../docs/adr/0009-separate-local-framework-adapters.md).

## Layout

- `src/index.ts` — `"use client"` entry; exports `useRaurusLocal`, `RaurusLocalProvider`, `UseRaurusLocalOptions`, `UseRaurusLocalResult`, `LocalRaurusProviderProps`, and `RaurusLocalProviderProps`.
- `src/hooks/use-raurus-local.ts` — `useRaurusLocal` adapts `createLocalRaurusController` from `@raurus/local` to React: keys by `usePathname()` or normalized explicit `pageId` from `@raurus/react`, creates/disposes a controller per Page/store/database/options effect (StrictMode-safe cleanup), maps controller `onPlaceholdersChange` to `providerProps.initialPlaceholders`, maps `onStateChange` to `saveStatus`/`hasUnpublishedDraft`/`publishable`, forwards `onPlaceholderChange`/`onEditModeChange`/`onSave`/`onPublish`/`resolveImage`, and returns `ready`, `placeholders`, `providerProps`, `providerKey`, `saveStatus`/`hasUnpublishedDraft`/`publishable`, `flush`, and `clear`. Pass `providerKey` as `RaurusProvider`'s `key` so `clear()` remounts Provider children and restores authored React JSX instead of only core-ui's captured defaults; `RaurusLocalProvider` wires this key internally. Local capability/copy defaults come from `@raurus/local` (`canEdit: true`, `hasAdminSurface: false`, local Drawer hint); errors go to `onError` or `console.error` and never drop dirty state.
- `src/components/raurus-local-provider.tsx` — `RaurusLocalProvider` uses `useRaurusLocal` and renders `RaurusProvider` from `@raurus/react` with `providerProps` once Local content is ready (showing `fallback` while loading); use `useRaurusLocal` directly when you need `clear()` or `flush()` outside the Provider.
- `src/**/*.test.tsx` — Chromium browser tests for hook lifecycle/options/StrictMode/errors/clear and Provider local editing flows over IndexedDB.

## Behavior and Standards

- This package is the opt-in React composition layer between `@raurus/react` and `@raurus/local`. Keep `@raurus/react` free of Local editing and `@raurus/local` free of React; future framework Local editing bindings follow the same separate-adapter pattern (ADR-0009). Do not import `@raurus/local` into `@raurus/core-ui` or `@raurus/react`.
- Do not duplicate local editing persistence here: `useRaurusLocal`/`RaurusLocalProvider` wrap `createLocalRaurusController` from `@raurus/local` and pass `LocalRaurusProviderProps` to `RaurusProvider`; keep controller lifecycle cleanup StrictMode-safe and route errors through `onError`/saveStatus without dropping dirty edits.
- Components use hooks, so entry modules keep `"use client"` for React Server Components.
- Local editing has no **Owner** or **Admin surface**: `canEdit` defaults to true, `hasAdminSurface` defaults to false, and docs/examples must call out per-origin/per-browser scope and eviction risk.
- Build config is the `pack` block in `vite.config.ts`: entry `src/index.ts`, declarations, and React/UI SDK/core-ui/local/react kept external. The pack disables Rolldown's `moduleLevelDirective` check because the bundled entry preserves `"use client"`. TypeScript paths and Vite `tsconfigPaths` resolve `@raurus/react` and `@raurus/core-ui` to source for tests/typechecking; the Vitest `test.alias` resolves `@raurus/local` to source so browser tests need no workspace builds and do not restore `@raurus/local`/`@raurus/core-ui` `dist/` concurrently with other package tests. `typecheck` still builds `@raurus/core-ui` and `@raurus/local` because `tsc` resolves `@raurus/local` through its emitted declarations.

## Testing

- `pnpm --filter @raurus/local-react test` runs Chromium browser tests with `@raurus/react`, `@raurus/core-ui`, and `@raurus/local` resolved from source (no workspace build step).
- `pnpm --filter @raurus/local-react typecheck` builds `@raurus/core-ui` and `@raurus/local` then runs `tsc --noEmit`; `pnpm --filter @raurus/local-react build` runs `vp pack`. Root `pnpm check` covers formatting/lint/type checks.
- Browser tests use unique IndexedDB database names and close/delete them after each test; keep React StrictMode and controller cleanup deterministic when adding cases.
