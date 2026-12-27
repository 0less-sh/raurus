# @raurus/local

Local editing persistence for **Draft** and **Published page** values plus **Local assets** using IndexedDB and object URLs. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Usage

Import `@raurus/core-ui` for the `<raurus-provider>` elements, then connect the Provider to local browser storage:

```ts
import "@raurus/core-ui";
import "@raurus/core-ui/style.css";
import { connectLocalRaurus } from "@raurus/local";

const session = await connectLocalRaurus({
    provider: "#page-provider", // or the provider element
    onError(error) {
        console.error(error.message);
    },
});

// Optional session controls:
await session.flush(); // save pending Draft changes immediately
await session.clear(); // delete this Page's Draft/Published values and stored Local assets
await session.disconnect(); // flush, remove listeners, revoke object URLs, close owned store
```

`provider` accepts a `<raurus-provider>` element (or CSS selector). By default the **Page** id is the current normalized pathname; pass `pageId` for explicit routing. Local editing uses IndexedDB database `raurus-local` with **Draft** and **Published page** values keyed by **Page** id, plus an asset store for image blobs.

Without options, `connectLocalRaurus`:

- loads the stored **Published page** and renders it through `replacePlaceholders`; entering **Edit mode** swaps to the stored **Draft** and exiting swaps back;
- ignores **Capture** changes, debounces Draft saves (400 ms default), flushes on Drawer exit, `pagehide`, and tab hide, and warns on `beforeunload` while dirty;
- validates stored shapes and safe URL schemes (relative/http(s)/data images; relative/http(s)/mailto/tel links), and rejects unsafe URLs on save with a message the Drawer can display;
- imports images through IndexedDB as blobs, displays them with session-cached `blob:` object URLs, persists only stable `local-asset:<id>` references, and removes replaced or cleared assets; object URLs are revoked when no longer referenced;
- implements local **Publish** by copying the saved Draft to the Published page (returns `false` for a no-op), shows the Launcher “Draft saved — publish to go live” cue only for saved Draft changes, and reports save/publish/load failures through `saveStatus` and `onError` without dropping dirty edits;
- enables **Edit capability** by default (`canEdit: true`), hides the Drawer's Dashboard/logout controls (`hasAdminSurface: false`), and supplies local Drawer hint copy. There is no **Owner**, session, or **Admin surface** locally.

**Local content** is per browser and origin. IndexedDB can be cleared or evicted, `blob:` object URLs are runtime handles and never persisted, and **Local editing** is not a replacement for the server-backed **Owner**/**Draft**/**Published page** model. Export/import and multi-tab sync are not implemented yet.

## Options

| Option | Default | Purpose |
| --- | --- | --- |
| `provider` | required | `<raurus-provider>` element or selector. |
| `pageId` | current pathname | Normalized Page id; query/trailing slashes do not distinguish Pages. |
| `canEdit` | `true` | **Edit capability** for local editing (no auth boundary). |
| `debounceMs` | `400` | Draft autosave debounce. |
| `databaseName` | `raurus-local` | IndexedDB database name. |
| `store` | IndexedDB store | Custom `LocalPageStore` adapter; skips creating/owning a store. |
| `indexedDB` | global `indexedDB` | IDB factory override. |
| `maxAssetBytes` | `10 MiB` | Maximum imported image size. |
| `allowedImageTypes` | png, jpeg, webp, gif, avif | Accepted image MIME types. |
| `hasAdminSurface` | `false` | Show Dashboard/logout controls in the Drawer. |
| `drawerHint` | local Drawer copy | Drawer hint text. |
| `onError` | `console.error` | Receives load/save/publish/clear errors, including Local asset load/delete failures. `resolveImage` rejections are thrown for the Drawer to display. |

Defaults are exported as `DEFAULT_LOCAL_DEBOUNCE_MS`, `DEFAULT_LOCAL_MAX_ASSET_BYTES`, `DEFAULT_LOCAL_ALLOWED_IMAGE_TYPES`, `DEFAULT_LOCAL_DATABASE_NAME`, and `DEFAULT_LOCAL_DRAWER_HINT`. `normalizeLocalPageId(pathname)` exposes Page id normalization.

## React

Use `useRaurusLocal` or `RaurusLocalProvider` from `@raurus/local-react` for React apps; both wrap `createLocalRaurusController` and pass `LocalRaurusProviderProps` (`initialPlaceholders`, flags, callbacks, `resolveImage`) to `RaurusProvider` from `@raurus/react` without manipulating custom-element DOM attributes. `useRaurusLocal` also exposes `ready`, `placeholders`, `providerKey`, state (`saveStatus`, `hasUnpublishedDraft`, `publishable`), `flush`, and `clear`; pass `key={local.providerKey}` on `RaurusProvider` so `clear()` remounts authored React JSX (`RaurusLocalProvider` does this internally). `@raurus/react` stays Local editing-free; see ADR-0009.

## Low-level store and controller

`createLocalRaurusController({ pageId?, store?, databaseName?, indexedDB?, debounceMs?, maxAssetBytes?, allowedImageTypes?, onError?, onPlaceholdersChange?, onStateChange? })` returns the headless controller (`initialize`, `getState`, `isDirty`, `handlePlaceholderChange`, `handleEditModeChange`, `flush`, `publish`, `resolveImage`, `clear`, `dispose`); use it for other framework adapters without duplicating local editing state. It owns an IndexedDB store unless `store` is provided and closes it on `dispose`.

`createIndexedDbLocalStore({ databaseName?, indexedDB? })` returns a `LocalPageStore` with `loadPage`, `saveDraft`, `publishPage`, `clearPage`, `createAsset`, `getAsset`, `deleteAsset`, and `close`. Stored Page content uses `local-asset:<assetId>` image URLs (exported as `LOCAL_ASSET_URL_PREFIX`); the controller translates them to object URLs for the Provider and back at the save boundary. Inject a custom store through `store` when you need another browser storage backend. Storage failures throw `LocalStorageError`.

## Scripts

- `pnpm --filter @raurus/local test` — build `@raurus/core-ui` and run Chromium browser tests
- `pnpm --filter @raurus/local typecheck` — build `@raurus/core-ui` and run TypeScript check
- `pnpm --filter @raurus/local build` — build `dist/`
