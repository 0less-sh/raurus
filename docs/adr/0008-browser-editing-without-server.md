# Browser editing without a server

> Status: implemented 2026-12-26 (`@raurus/browser`, `@raurus/core`, `@raurus/react`, `examples/plain-html-no-server`, `examples/react-no-server`). This ADR accepts the **Browser editing** approach; the follow-ups listed in Consequences remain in the roadmap and in the research note. Amended 2026-12-27 by [ADR-0009](0009-separate-browser-framework-adapters.md): React Browser editing bindings now live in `@raurus/browser-react` instead of `@raurus/react`. Amended 2026-12-28 by [ADR-0010](0010-dynamic-paths-and-i18n.md): custom `basePath`/rewrites/locale Page identity now uses `@raurus/core/page-paths` contracts; Raurus interface copy is English-only, so no localized Browser Drawer copy is added.

Browser editing lets a browser edit **Placeholders** and persist **Browser content** (**Draft** and **Published page** values plus **Browser asset** image blobs) in IndexedDB with no `@raurus/server` runtime or **Owner** session. It is an additive path for prototypes, demos, static previews, and browser authoring, not a replacement for the server-backed Draft/Published page and Owner model. `@raurus/core` stays free of IndexedDB and persistence; `@raurus/browser` owns storage, object URLs, and wiring a `<raurus-provider>`.

## Considered Options

- **Put IndexedDB inside `@raurus/core`** — dropped. Core-ui remains framework-agnostic editing state with no `fetch` or content persistence; browser storage is an adapter, like the HTTP session in `useRaurusPage`.
- **Keep browser persistence in each example with `localStorage` and data URLs** — dropped. It duplicates session logic per example, caps images by localStorage quota (~1 MB data URLs), and keeps server-only Drawer controls and copy hard-coded as CSS/DOM hacks.
- **Extract the shared `PageStore` seam and refactor `useRaurusPage` now** — deferred. HTTP `useRaurusPage` and Browser editing `connectBrowserRaurus` currently share behavior (capture filtering, debounce/flush, URL validation, no-op Publish, image errors, beforeunload) by contract and tests rather than one extracted state machine; extracting the seam stays a roadmap follow-up if the duplication grows.
- **Export/import and cross-tab sync in v1** — deferred. IndexedDB alone cannot feed builds or ensure durable backups; export/import, dev-time file persistence, and conflict handling need their own design.
- **Hide admin controls by omitting `dashboardUrl`** — dropped. Omitting falls back to `/_raurus`; use an explicit `hasAdminSurface` capability plus `drawerHint` copy.

## Decision

### `@raurus/browser`

- Browser-only, framework-agnostic package exporting `connectBrowserRaurus`, `createBrowserRaurusController`, `createIndexedDbBrowserStore`, `normalizeBrowserPageId`, `BrowserStorageError`, `BROWSER_ASSET_URL_PREFIX`, defaults/types. The headless controller owns Draft/Published state, saves, Publish, assets/object URLs, validation, errors, and lifecycle; `connectBrowserRaurus` is the `<raurus-provider>` DOM adapter. It depends on `@raurus/core` types and Provider elements but has no React dependency.
- `useRaurusBrowser` and `RaurusBrowserProvider` in `@raurus/browser-react` (moved from `@raurus/react` by ADR-0009) adapt `createBrowserRaurusController` to React Provider props without custom-element DOM attribute/event wiring. `useRaurusBrowser` returns `ready`, `providerProps`, `providerKey`, state, `flush`, and `clear`; pass `providerKey` as `RaurusProvider`'s `key` so `clear()` remounts Provider children and restores authored React JSX (needed because stored content may be used as initial React props/children), and `RaurusBrowserProvider` applies it internally while showing `fallback` until ready. This keeps React **Browser editing** on the same controller behavior without React in `@raurus/browser` or custom-element DOM hacks.
- `createIndexedDbBrowserStore({ databaseName?, indexedDB? })` implements `BrowserPageStore` over IndexedDB database `raurus-browser`:
  - `pages` object store keyed by normalized Page id holds `{ version: 1, pageId, draft, published }` records with validated Placeholder arrays;
  - `assets` object store keyed by asset id holds `{ id, blob, filename, contentType, size, createdAt }`;
  - `loadPage`, `saveDraft`, `publishPage`, `clearPage`, `createAsset`, `getAsset`, `deleteAsset`, and `close` run transactions, wrap storage errors in actionable `BrowserStorageError` messages, validate shapes/safe URLs on input and read, copy Draft to Published atomically on `publishPage` (returning `false` for equal content), and delete Browser assets that are no longer referenced by any stored Page after draft saves, publishes, and clears.
- `connectBrowserRaurus({ provider, pageId?, canEdit?, debounceMs?, store?, ... })` wires a `<raurus-provider>`:
  - Page id defaults to the normalized current pathname; IndexedDB database defaults to `raurus-browser`; a custom `store` skips creating/owning one;
  - loads Published content for display and swaps to Draft in Edit mode, restoring authored content for ids missing from the map;
  - ignores `"capture"` placeholder changes, debounces Draft saves (400 ms default) with a serialized drain loop and version counters, flushes on Drawer exit, `pagehide`, and tab hide, warns on `beforeunload` while dirty, and keeps dirty state on failure with `saveStatus: "error"` plus `onError`;
  - implements **Publish** (flush Draft, no-op `false` when Draft equals Published), Launcher “Draft saved” cue only for saved Draft differences (`!dirty && draft !== published`), and Publish disabled while dirty;
  - resolves imported images via `resolveImage`: validates allowed MIME types (png/jpeg/webp/gif/avif) and size limit (10 MiB default), stores the Blob in IndexedDB before referencing it, returns a cached object URL, and prunes unreferenced uploads;
  - validates stored and written Placeholder shapes and URL schemes (images relative/http(s)/`data:image` plus `browser-asset:` stored refs; links relative/http(s)/mailto/tel; reject temporary `blob:` and unsafe schemes) with messages the Drawer can display;
  - defaults `canEdit: true` (no auth boundary), sets `hasAdminSurface: false` and browser Drawer hint copy, and exposes `flush`, `clear`, and `disconnect`. `disconnect` flushes, removes listeners, clears Provider callbacks/capability, restores authored content, revokes object URLs, and closes an owned store.
- Persisted image identity is a stable `browser-asset:<id>` URL stored in `Data.url`. Runtime values use `URL.createObjectURL` via one cached object URL per asset id, shared across Draft/Published so equality comparisons work. `blob:` URLs are never persisted, are translated back to `browser-asset:<id>` at the save boundary, and object URLs are revoked when content no longer references the asset or the session disconnects. Missing assets load as an empty URL and report an error.

### Core-ui capability and copy

- `@raurus/core` gains `hasAdminSurface` (default true; state + sync) and `drawerHint` (default `DEFAULT_DRAWER_HINT`) options/state. When `hasAdminSurface` is false, the Drawer hides the Dashboard link and logout form and leaves only the position-mode control in its menu. `DEFAULT_DRAWER_HINT` is exported from core and re-exported by `@raurus/react`; `RaurusProvider` forwards both options.
- This is a capability/copy seam, not permission logic: core still reads caller-supplied `canEdit`, `publishable`, and `hasUnpublishedDraft`; server integrations keep existing Dashboard/logout behavior by default.

### Examples

- `examples/plain-html-no-server` imports `@raurus/core`, its stylesheet, and `@raurus/browser`, calls `connectBrowserRaurus({ provider: "#page-provider", onError })`, and wires **Clear browser content** to `session.clear()`. Storage, validation, image blobs, Drawer admin-control hiding, browser Drawer hint, and reload/Publish behavior live in `@raurus/browser`.
- `examples/react-no-server` is a Vite+ React 19 app using `useRaurusBrowser()` from `@raurus/browser-react` with `RaurusProvider` from `@raurus/react` (`key={browser.providerKey}` + `browser.providerProps`), `RaurusEditableText`, `RaurusEditableImage`, and `RaurusEditableLink`; `browser.providerProps` wires Browser Draft/Published editing and **Clear browser content** calls `browser.clear()`. `RaurusBrowserProvider` from `@raurus/browser-react` offers the same browser setup for React apps that do not need `clear()`.

## Consequences

- Browser editing works in a single browser/origin without a backend, and image support is no longer bounded by localStorage data-URL limits. IndexedDB can still be cleared/evicted, and **Browser content** is invisible to other browsers and devices; docs call this out.
- There is no **Owner** or **Admin surface** authorization in Browser editing; `canEdit` defaults to true for per-browser authoring/preview. A deployed static site enabling **Browser editing** exposes per-visitor browser edits, not **Owner** editing. Integrators must decide who may edit.
- `@raurus/browser` and `@raurus/browser-react` are public and versioned by Changesets; new `@raurus/core` options/state and `@raurus/react` forwarding are minor changes, and ADR-0009 adds `@raurus/browser-react` as a new public package.
- Export/import of **Browser content** and **Browser assets**, dev-time persistence into project files, multi-tab sync/conflict handling, server sync/asset migration, storage persistence requests (`navigator.storage.persist`), sharing placeholder validation/URL rules with `@raurus/server`, custom `basePath`/i18n Page ids, and extracting a shared HTTP/browser `PageStore` seam remain roadmap follow-ups. Server-backed content cannot reference `browser-asset:` values; syncing **Browser content** to a server would need blob upload and URL rewriting.
