# Plain HTML without Server Example

A static HTML page that uses `@raurus/core-ui` Web Components with `@raurus/local` and no React or `@raurus/server` runtime. Local content (Draft and Published page values) is stored per Page path in browser IndexedDB, and Local assets (imported images) are stored as blobs and resolved to object URLs at runtime, so the full edit → autosave Draft → Publish flow works in one browser without a backend.

No authentication is configured, so `can-edit` is enabled for every visitor as a demo shortcut. Local content is per browser and origin, and browser storage can be cleared or evicted; this is local authoring/preview, not a replacement for the server-backed Owner/Draft/Published page model. `@raurus/local` hides the Drawer's server-only Dashboard and logout controls and supplies local Drawer hint copy; `Clear local content` deletes the Page's Local content and Local assets.

## What it shows

- Static `index.html` markup with `<raurus-provider>` and `<raurus-editable>` fields for text, images, and links. The Provider is hidden with `data-local-loading` until local content loads so authored defaults do not flash before stored values.
- `src/main.ts` imports `@raurus/core-ui` and its stylesheet, then calls `connectLocalRaurus({ provider: "#page-provider", onError })`. No Draft, Publish, storage, or image handling code lives in the example.
- `connectLocalRaurus` loads the stored Published page, resolves Local assets to cached object URLs, defaults to `canEdit: true`, wires debounced Draft autosave and Publish, validates Placeholder shapes/safe URLs, ignores `"capture"` changes, and cleans up object URLs and unused assets.
- **Clear local content** calls `session.clear()`, restoring authored HTML.
- `@raurus/core-ui/style.css` plus a small plain CSS theme; no framework or Tailwind build step.

## Scripts

- `pnpm dev` — Vite+ dev server on port 3002
- `pnpm build` — static production build in `dist/`
- `pnpm preview` — preview the production build
- `pnpm test` — Playwright + Vitest Node E2E suite
- `pnpm typecheck` — TypeScript check
