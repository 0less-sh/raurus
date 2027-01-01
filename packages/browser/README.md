# @raurus/browser

Browser editing persistence for **Draft** and **Published page** values plus **Browser assets** using IndexedDB and object URLs. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Usage

Import `@raurus/core` for the `<raurus-provider>` elements, then connect the Provider to browser storage:

```ts
import "@raurus/core";
import "@raurus/core/style.css";
import { connectBrowserRaurus } from "@raurus/browser";

const session = await connectBrowserRaurus({
    provider: "#page-provider", // or the provider element
    onError(error) {
        console.error(error.message);
    },
});

// Optional session controls:
await session.flush(); // save pending Draft changes immediately
await session.clear(); // delete this Page's Draft/Published values and stored Browser assets
await session.disconnect(); // flush, remove listeners, revoke object URLs, close owned store
```

`provider` accepts a `<raurus-provider>` element (or CSS selector). By default the **Page** id resolves the current browser pathname through `pagePaths` (default `createRaurusPagePaths()`) and optional app-resolved `locale`; pass `pageId` for explicit routing. Browser editing uses IndexedDB database `raurus-browser` with **Draft** and **Published page** values keyed by **Page** id, plus an asset store for image blobs.

Without options, `connectBrowserRaurus`:

- loads the stored **Published page** and renders it through `replacePlaceholders`; entering **Edit mode** swaps to the stored **Draft** and exiting swaps back;
- ignores **Capture** changes, debounces Draft saves (400 ms default), flushes on Drawer exit, `pagehide`, and tab hide, and warns on `beforeunload` while dirty;
- validates stored shapes and safe URL schemes (relative/http(s)/data images; relative/http(s)/mailto/tel links), and rejects unsafe URLs on save with a message the Drawer can display;
- imports images through IndexedDB as blobs, displays them with session-cached `blob:` object URLs, persists only stable `browser-asset:<id>` references, and removes replaced or cleared assets; object URLs are revoked when no longer referenced;
- implements **Publish** by copying the saved Draft to the Published page (returns `false` for a no-op), shows the Launcher “Draft saved — publish to go live” cue only for saved Draft changes, and reports save/publish/load failures through `saveStatus` and `onError` without dropping dirty edits;
- enables **Edit capability** by default (`canEdit: true`), hides the Drawer's Dashboard/logout controls while keeping the position and Raurus UI theme menu switches (`hasAdminSurface: false`), and supplies browser Drawer hint copy. There is no **Owner**, session, or **Admin surface** boundary.

**Browser content** is per browser and origin. IndexedDB can be cleared or evicted, `blob:` object URLs are runtime handles and never persisted, and **Browser editing** is not a replacement for the server-backed **Owner**/**Draft**/**Published page** model. Export/import and multi-tab sync are not implemented yet.

## Options

| Option | Default | Purpose |
| --- | --- | --- |
| `provider` | required | `<raurus-provider>` element or selector. |
| `pageId` | resolved current pathname | Explicit canonical Page id; overrides `pagePaths`/`locale`. |
| `pagePaths` | `createRaurusPagePaths()` | `RaurusPagePaths` Page path policy from `@raurus/core/page-paths`, or an i18n adapter package (`@raurus/paraglide`, `@raurus/next-intl`, `@raurus/i18next`) (`basePath`, locale policies, rewrites). |
| `locale` | none | App-resolved locale passed to `resolvePageId`. |
| `canEdit` | `true` | **Edit capability** for browser editing (no auth boundary). |
| `debounceMs` | `400` | Draft autosave debounce. |
| `databaseName` | `raurus-browser` | IndexedDB database name. |
| `store` | IndexedDB store | Custom `BrowserPageStore` adapter; skips creating/owning a store. |
| `indexedDB` | global `indexedDB` | IDB factory override. |
| `maxAssetBytes` | `10 MiB` | Maximum imported image size. |
| `allowedImageTypes` | png, jpeg, webp, gif, avif | Accepted image MIME types. |
| `hasAdminSurface` | `false` | Show Dashboard/logout controls in the Drawer. |
| `drawerHint` | browser Drawer copy | Drawer hint text. |
| `onError` | `console.error` | Receives load/save/publish/clear errors, including Browser asset load/delete failures. `resolveImage` rejections are thrown for the Drawer to display. |

Defaults are exported as `DEFAULT_BROWSER_DEBOUNCE_MS`, `DEFAULT_BROWSER_MAX_ASSET_BYTES`, `DEFAULT_BROWSER_ALLOWED_IMAGE_TYPES`, `DEFAULT_BROWSER_DATABASE_NAME`, and `DEFAULT_BROWSER_DRAWER_HINT`. `normalizeBrowserPageId(pathname)` exposes Page id normalization and delegates to `@raurus/core/page-paths`'s `normalizePageId`.

## React and Vue

Use `useRaurusBrowser` or `RaurusBrowserProvider` from `@raurus/browser-react` for React apps, or `@raurus/browser-vue` for Vue apps; each wraps `createBrowserRaurusController` and passes `BrowserRaurusProviderProps` (`initialPlaceholders`, flags, callbacks, `resolveImage`) to its framework Provider without manipulating custom-element DOM attributes. Both expose `ready`, `placeholders`, `providerKey`, state (`saveStatus`, `hasUnpublishedDraft`, `publishable`), `flush`, and `clear` (React values, Vue refs); bind `providerKey` as the Provider `key` so `clear()` remounts authored markup (each `RaurusBrowserProvider` does this internally). Base framework packages stay free of Browser editing; see ADR-0009.

## Low-level store and controller

`createBrowserRaurusController({ pageId?, pagePaths?, locale?, store?, databaseName?, indexedDB?, debounceMs?, maxAssetBytes?, allowedImageTypes?, onError?, onPlaceholdersChange?, onStateChange? })` returns the headless controller (`initialize`, `getState`, `isDirty`, `handlePlaceholderChange`, `handleEditModeChange`, `flush`, `publish`, `resolveImage`, `clear`, `dispose`); use it for other framework adapters without duplicating browser editing state. It owns an IndexedDB store unless `store` is provided and closes it on `dispose`.

`createBrowserRaurusBinding(options?)` is the framework-neutral controller-to-Provider binding for reactive adapters (`getSnapshot`, `subscribe`, `sync`, `flush`, `clear`, `dispose`). It resolves Page ids with `pagePaths`/`locale`, reuses the controller when inputs are unchanged, derives `providerProps`/state/`providerKey`, replaces the controller on Page/store changes, and normalizes load and lifecycle errors. `@raurus/browser-react` and `@raurus/browser-vue` are thin reactive wrappers over this seam.

`createIndexedDbBrowserStore({ databaseName?, indexedDB? })` returns a `BrowserPageStore` with `loadPage`, `saveDraft`, `publishPage`, `clearPage`, `createAsset`, `getAsset`, `deleteAsset`, and `close`. Stored Page content uses `browser-asset:<assetId>` image URLs (exported as `BROWSER_ASSET_URL_PREFIX`); the controller translates them to object URLs for the Provider and back at the save boundary. Inject a custom store through `store` when you need another browser storage backend. Storage failures throw `BrowserStorageError`.

`createBrowserPageStore({ store, pageId, ... })` adapts a `BrowserPageStore` to the shared page-bound `PageStore` seam in `@raurus/client` for shared page client flows, including browser-asset object-URL translation and save validation.

## Scripts

- `pnpm --filter @raurus/browser test` — build `@raurus/core`/`@raurus/client` and run Chromium browser tests
- `pnpm --filter @raurus/browser typecheck` — build `@raurus/core`/`@raurus/client` and run TypeScript check
- `pnpm --filter @raurus/browser build` — build `dist/`
