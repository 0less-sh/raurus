# Plain HTML without Server Example

`plain-html-no-server` is a vanilla TypeScript + HTML example using `@raurus/core` with `@raurus/browser` for Browser editing Draft/Published page persistence in IndexedDB. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `index.html` contains the authored placeholder markup plus a dynamic URL demo nav (`/`, `/blog/hello-world`, `/blog/second-post`) and `#page-path` display; the header includes the app-owned **Site theme: Dark/Light** button (`#app-theme-toggle`, `data-app-theme-toggle`, `.dark` on `<html>`, `localStorage["app-theme"]`, separate from the Drawer's `data-raurus-theme`/`raurus.theme`). `src/main.ts` imports `@raurus/core`, its stylesheet, and `@raurus/browser`, initializes the app theme, updates `#page-path` from `window.location.pathname`, then calls `connectBrowserRaurus({ provider: "#page-provider", onError })` and wires **Clear browser content** to `session.clear()`. Each concrete pathname is a separate Browser-editing Page with its own IndexedDB Draft/Published content; Vite's dev/preview fallback serves `index.html` for nested paths. Keep persistence, Browser asset blobs, validation, Drawer admin-control hiding, and browser Drawer copy in `@raurus/browser`, not in this example.
- The `<raurus-provider>` starts with `data-browser-loading` and CSS hides it (`visibility: hidden`) until `connectBrowserRaurus` resolves (the promise `.finally` clears the attribute, and the outer error handler also clears it) so authored defaults never flash before stored Browser content is applied. Keep this loading gate when editing the example.
- `@raurus/browser` defaults to `canEdit: true` because there is no auth boundary here; that all-visitors demo shortcut must not be copied to a production site without deciding who may edit. Browser content is per browser/origin and IndexedDB can be cleared or evicted, so docs must not imply durable authoring storage.
- `src/style.css` is only the example theme (it does not hide Drawer controls). The Drawer's Dashboard/logout entries are hidden by core's `hasAdminSurface: false` option applied by `@raurus/browser`, while the position and Raurus UI theme menu switches remain.
- Edit mode shortcuts are library behavior: double-clicking an Editable field enters Edit mode when `canEdit` is true, and Escape exits it (closing an open Drawer menu first). Do not add example-specific listeners.
- Scripts: `pnpm dev` (`vp dev --port 3002`), `pnpm build`, `pnpm preview`, `pnpm test`, `pnpm typecheck`.

## Verification

- Build with `pnpm --filter plain-html-no-server-example build`, typecheck with `pnpm --filter plain-html-no-server-example typecheck`, and run the Playwright + Vitest Node E2E suite with `pnpm --filter plain-html-no-server-example test`.
- `e2e/browser-editing.test.ts` starts an ephemeral `vp dev` server per suite, creates a fresh Playwright context per test, and covers authored HTML/loading gate, Draft privacy, reload persistence, Publish, Clear browser content confirmation, IndexedDB image uploads, unsupported MIME rejection, and dynamic URL navigation (`/`↔`/blog/hello-world`) updating the displayed Page path while keeping Browser drafts isolated per Page, plus separate app theme and Raurus Drawer theme switching (`app-theme` vs `raurus.theme`/`data-raurus-theme`).
