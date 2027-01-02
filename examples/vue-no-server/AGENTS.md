# Vue without Server Example

`vue-no-server` is a Vite+ Vue 3 example using `@raurus/vue` components with `@raurus/browser-vue` and `@raurus/browser` for Browser editing Draft/Published page persistence in IndexedDB. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `src/main.ts` imports `@raurus/vue/style.css`, the example stylesheet, and mounts `<App />`.
- `src/App.vue` calls `useRaurusBrowser({ onError })` from `@raurus/browser-vue`, binds `:key="browser.providerKey.value"` and `v-bind="browser.providerProps.value"` onto `RaurusProvider` from `@raurus/vue`, and renders categorized `RaurusEditableText`/`RaurusEditableImage`/`RaurusEditableLink` components plus the app-owned **Site theme: Dark/Light** button (`data-app-theme-toggle`, `.dark` on `<html>`, `localStorage["app-theme"]`, independent from the Drawer's `data-raurus-theme`/`raurus.theme`). It also renders a dynamic URL demo nav (`/`, `/blog/hello-world`, `/blog/second-post`) and displays the current Page id derived from `browser.providerKey` (before the `:generation` suffix); each pathname gets separate IndexedDB Browser content and `providerKey` remounts across navigation and **Clear browser content**.
- Edit mode shortcuts are library behavior: double-clicking an Editable field enters Edit mode when `canEdit` is true, and Escape exits it (closing an open Drawer menu first). Do not add example-specific listeners.
- `useRaurusBrowser` supplies `ready`, `providerProps`, `providerKey`, `flush`, `clear`, and state refs; `RaurusBrowserProvider` wraps the same setup for apps that only need a Provider wrapper. The example uses the composable directly so **Clear browser content** can call `browser.clear()`. Browser editing defaults to `canEdit: true` because there is no auth boundary here; that all-visitors demo shortcut must not be copied to a production site without deciding who may edit. Browser content is per browser/origin and IndexedDB can be cleared or evicted.
- Scripts: `pnpm dev` (`vp dev --port 3005`), `pnpm build`, `pnpm preview`, `pnpm test`, `pnpm typecheck`. `typecheck` and `test` build `@raurus/e2e`, `@raurus/vue`, and `@raurus/browser-vue` first.

## Verification

- Build with `pnpm --filter vue-no-server-example build`, typecheck with `pnpm --filter vue-no-server-example typecheck`, and run the Playwright + Vitest Node E2E suite with `pnpm --filter vue-no-server-example test`.
- `e2e/browser-editing.test.ts` starts an ephemeral `vp dev` server per suite, creates a fresh Playwright context per test, and covers Drawer-to-Vue text sync, Draft privacy/reload/Publish, `providerKey` remount after Clear restores authored Vue template content, IndexedDB image uploads, Drawer link edits, dynamic URL navigation (`/` ↔ `/blog/hello-world`) updating the displayed Page id while keeping Browser drafts isolated per Page, and separate app theme vs Raurus Drawer theme switching (`app-theme`/`.dark` vs `raurus.theme`/`data-raurus-theme`).
