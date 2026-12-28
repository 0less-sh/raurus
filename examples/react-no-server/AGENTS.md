# React without Server Example

`react-no-server` is a Vite+ React 19 example using `@raurus/react` components with `@raurus/browser-react` and `@raurus/browser` for Browser editing Draft/Published page persistence in IndexedDB. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `src/main.tsx` imports `@raurus/react/style.css`, the example stylesheet, and mounts `<App />` with React `StrictMode`; keep StrictMode working so browser controller setup/cleanup stays idempotent.
- `src/App.tsx` calls `useRaurusBrowser({ onError })` from `@raurus/browser-react`, spreads `browser.providerProps` onto `<RaurusProvider key={browser.providerKey}>` from `@raurus/react`, and renders categorized `RaurusEditableText`/`RaurusEditableImage`/`RaurusEditableLink` components. It also renders a dynamic URL demo nav (`/`, `/blog/hello-world`, `/blog/second-post`) and displays the current Page id derived from `browser.providerKey` (before the `:generation` suffix); each pathname gets separate IndexedDB Browser content and `providerKey` remounts across navigation and **Clear browser content**. Keep the `providerKey` so **Clear browser content** remounts authored React JSX. Keep persistence, Browser asset blobs/object URLs, validation, Drawer admin-control hiding, and browser Drawer copy in `@raurus/browser`, and the React Browser editing adapter in `@raurus/browser-react`, not in the example.
- `useRaurusBrowser` supplies `ready`, `providerProps`, `flush`, `clear`, and state; `RaurusBrowserProvider` wraps the same setup for apps that only need a Provider wrapper. The example uses the hook directly so **Clear browser content** can call `browser.clear()`. Browser editing defaults to `canEdit: true` because there is no auth boundary here; that all-visitors demo shortcut must not be copied to a production site without deciding who may edit. Browser content is per browser/origin and IndexedDB can be cleared or evicted.
- Scripts: `pnpm dev` (`vp dev --port 3004`), `pnpm build`, `pnpm preview`, `pnpm test`, `pnpm typecheck`.

## Verification

- Build with `pnpm --filter react-no-server-example build`, typecheck with `pnpm --filter react-no-server-example typecheck`, and run the Playwright + Vitest Node E2E suite with `pnpm --filter react-no-server-example test`.
- `e2e/browser-editing.test.ts` starts an ephemeral `vp dev` server per suite, creates a fresh Playwright context per test, and covers Drawer-to-React text sync, Draft privacy/reload/Publish, `providerKey` remount after Clear restores authored React JSX, IndexedDB image uploads, Drawer link edits, and dynamic URL navigation (`/`↔`/blog/hello-world`) updating the displayed Page id while keeping Browser drafts isolated per Page.
