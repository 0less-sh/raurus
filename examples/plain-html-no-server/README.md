# Plain HTML without Server Example

A static HTML page that uses `@raurus/core-ui` Web Components directly, with no React and no `@raurus/server` runtime. Draft and Published content are stored in `localStorage` per page path, so the full edit → autosave draft → Publish flow works in one browser without a backend.

This is a thin browser-local prototype, not a replacement for the server-backed Owner/Draft/Published model. There is no authentication, so `can-edit` is enabled for every visitor as a demo shortcut. Content is per browser and origin, image uploads are stored as data URLs (up to 1 MB in this example), and the Drawer's server-only Dashboard/logout controls are hidden with example CSS. There is no Publish capability in the Drawer when `onPublish` is omitted, but this example implements local draft/published storage so Publish and the launcher “Draft saved” cue match the rest of the library.

## What it shows

- Static `index.html` markup with `<raurus-provider>` and `<raurus-editable>` fields for text, images, and links.
- `src/main.ts` sets `onSave`, `onPublish`, and `resolveImage` properties on the provider, listens for `placeholderchange` and `editmodechange`, and swaps the displayed content between Draft and Published maps.
- Local draft/published snapshots are validated before loading from `localStorage`; writes surface quota/unavailable errors through the Drawer status and page notice. **Clear local content** restores authored HTML.
- `@raurus/core-ui/style.css` plus a small plain CSS theme; no framework or Tailwind build step.

## Scripts

- `pnpm dev` — Vite+ dev server on port 3002
- `pnpm build` — static production build in `dist/`
- `pnpm preview` — preview the production build
- `pnpm typecheck` — TypeScript check
