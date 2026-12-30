# Plain HTML without Server Example

A static HTML page that uses `@raurus/core` Web Components with `@raurus/browser` and no React or `@raurus/server` runtime. Browser content (Draft and Published page values) is stored per Page path in browser IndexedDB, and Browser assets (imported images) are stored as blobs and resolved to object URLs at runtime, so the full edit → autosave Draft → Publish flow works in one browser without a backend.

No authentication is configured, so `can-edit` is enabled for every visitor as a demo shortcut. Browser content is per browser and origin, and browser storage can be cleared or evicted; this is per-browser authoring/preview, not a replacement for the server-backed Owner/Draft/Published page model. `@raurus/browser` hides the Drawer's server-only Dashboard and logout controls and supplies browser Drawer hint copy; `Clear browser content` deletes the Page's Browser content and Browser assets.

## What it shows

- Static `index.html` markup with `<raurus-provider>` and `<raurus-editable>` fields for text, images, and links; the example theme switcher (`#app-theme-toggle`) toggles `.dark` and `localStorage["app-theme"]` separately from the Drawer's Raurus theme (`data-raurus-theme`/`raurus.theme`). The Provider is hidden with `data-browser-loading` until browser content loads so authored defaults do not flash before stored values.
- `src/main.ts` imports `@raurus/core` and its stylesheet, wires the app-owned **Site theme: Dark/Light** button (`#app-theme-toggle`, `data-app-theme-toggle`, `.dark` on `<html>`, `localStorage["app-theme"]`) independently from the Drawer's Raurus UI theme (`data-raurus-theme`, `localStorage["raurus.theme"]`), then calls `connectBrowserRaurus({ provider: "#page-provider", onError })`. No Draft, Publish, storage, or image handling code lives in the example.
- `connectBrowserRaurus` loads the stored Published page, resolves Browser assets to cached object URLs, defaults to `canEdit: true`, wires debounced Draft autosave and Publish, validates Placeholder shapes/safe URLs, ignores `"capture"` changes, and cleans up object URLs and unused assets.
- Double-clicking any editable field enters Edit mode when `can-edit` is enabled, and Escape exits it (closing an open Drawer menu first) while keeping edit capability enabled, matching the owner flow in server-backed examples.
- A dynamic URL demo nav links between `/`, `/blog/hello-world`, and `/blog/second-post` and displays the current Page path in `#page-path`; each concrete pathname keeps separate Browser Draft/Published IndexedDB content (Vite's dev/preview fallback serves `index.html` for nested paths).
- **Clear browser content** calls `session.clear()`, restoring authored HTML.
- `@raurus/core/style.css` plus a small plain CSS theme; no framework or Tailwind build step.

## Scripts

- `pnpm dev` — Vite+ dev server on port 3002
- `pnpm build` — static production build in `dist/`
- `pnpm preview` — preview the production build
- `pnpm test` — Playwright + Vitest Node E2E suite
- `pnpm typecheck` — TypeScript check
