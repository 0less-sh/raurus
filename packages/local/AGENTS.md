# @raurus/local

Browser-local Draft and Published content persistence for Raurus using IndexedDB and object URLs. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Layout

- `src/index.ts` — browser entry; exports `connectLocalRaurus`, `createIndexedDbLocalStore`, `LocalStorageError`, `normalizeLocalPageId`, `LOCAL_ASSET_URL_PREFIX`, defaults/constants, and public types.
- `src/assets/local-asset-url.ts` — persisted `local-asset:<id>` URL prefix/pattern, builders, and parsers.
- `src/page-id.ts` — `normalizeLocalPageId` (decodeURI, leading `/`, trailing slashes removed, `/` root; matches React/server Page identity).
- `src/placeholders/data.ts` — runtime Placeholder shape validation, safe URL-scheme validation (images relative/http(s)/data:image; links relative/http(s)/mailto/tel; stored images also allow valid `local-asset:` refs; runtime `blob:` URLs are rejected unless translated by the session), equality/map helpers, and cloning.
- `src/store/` — `LocalPageStore` interface, `LocalStorageError`, constants, and the IndexedDB implementation (`pages` keyed by `pageId` with `{ version: 1, pageId, draft, published }`; `assets` keyed by `id` with `{ id, blob, filename, contentType, size, createdAt }`). Store methods validate input and records, run read/write transactions, atomically copy Draft to Published on `publishPage` (boolean no-op when equal), and delete assets no longer referenced by any Page record after draft saves, publishes, and clears. Operations wrap IndexedDB/DOM errors in clear `LocalStorageError` messages; unsupported/quota errors stay actionable.
- `src/session/connect-local-raurus.ts` — framework-agnostic `<raurus-provider>` wiring. Waits for core-ui registration, resolves a provider element/selector, requires an initialized `api`, loads the stored Page with `onError` graceful fallback, resolves `local-asset:` refs to one cached object URL per asset id (`URL.createObjectURL`), applies Published content, sets Provider options, and listens for `placeholderchange`/`editmodechange` DOM events. Keeps mutable Draft/Published maps, ignores `reason === "capture"`, debounces Draft saves with a serialized drain loop/version counters, flushes on Drawer save/exit + `pagehide` + tab hide, warns on `beforeunload` while dirty, implements Publish/no-op and `resolveImage` (MIME/size validation, IDB blob store, object URL), tracks uploaded assets and prunes unreferenced ones, and revokes unused/cleared object URLs. `clear()` clears the store, assets, maps, and authored HTML; `disconnect()` flushes, removes listeners, restores authored content, clears Provider callbacks/capability, revokes object URLs, and closes an owned store. Errors go to `onError` (default `console.error`) and save/publish/clear failures set `saveStatus = "error"` without losing dirty state.
- `src/session/types.ts`, `src/session/constants.ts` — Provider element/options/session types and defaults (debounce, upload limits, allowed image MIME enum/list, local Drawer hint copy).
- `src/**/*.test.ts` — Chromium browser tests for store persistence/atomic publish/asset cleanup/validation and session loading/autosave/reload/Publish/images/clear/errors/URL safety.

## Behavior and Standards

- Keep `@raurus/core-ui` free of IndexedDB and fetch/persistence logic; `@raurus/local` owns browser storage, object-URL lifecycle, and Provider wiring. Only `@raurus/core-ui` types/API are referenced (build keeps `@raurus/core-ui` external).
- Core-ui `hasAdminSurface` and `drawerHint` options drive the Drawer: `hasAdminSurface` defaults true, so to hide Dashboard/logout controls for local editing set the `has-admin-surface="false"` attribute (setting the boolean property to false only removes the attribute, which falls back to the default true). `drawerHint` is state-synced copy. `publishable` also defaults true; disable with the `publishable="false"` attribute.
- Provider DOM contract: value options (`onSave`, `onPublish`, `resolveImage`) are properties; callback options (`placeholderchange`, `editmodechange`) are DOM events with `event.detail.value`. `hasUnpublishedDraft` reflects saved Draft differences only (`!dirty && draft !== published`), matching the Launcher “Draft saved” cue; dirty edits keep Publish disabled.
- `local-asset:<id>` is the only persisted image identity; never persist `blob:` URLs. Reuse one cached object URL per asset id across Draft/Published so equality comparisons work, translate `blob:` URLs back to stable references at save, and always revoke object URLs when content is cleared/replaced/disconnected. Missing assets load with an empty URL and report an error.
- Image uploads validate MIME type and byte size before creating an IndexedDB asset; store the blob before referencing it. Imported images are stored as blobs, never data URLs; existing `data:image` URLs already in content remain valid.
- All stored and written content is validated for shape and safe URL schemes at the store boundary (defense in depth) as well as for specific session errors. Do not silently accept unsafe `javascript:`/`data:text/html` links or temporary `blob:` URLs.
- Keep storage keys/constants scoped to their module; string-literal sets use `*_ENUM` enum objects with derived types and `as const satisfies` lists (for example `LOCAL_IMAGE_TYPE_ENUM` / `DEFAULT_LOCAL_ALLOWED_IMAGE_TYPES`). Export user-facing defaults from `src/index.ts`.
- Local editing has no Owner/admin boundary: `canEdit` defaults to true for local authoring/preview; docs and examples must call out per-origin/per-browser scope, eviction risk, and that it is not a replacement for server Draft/Published pages. See ADR-0008.

## Testing

- `pnpm --filter @raurus/local test` builds `@raurus/core-ui` first because Vite resolves its `dist/` exports, then runs browser tests in Chromium (Playwright).
- `pnpm --filter @raurus/local typecheck` runs `tsc --noEmit`; `pnpm --filter @raurus/local build` runs `vp pack`. Root `pnpm check` covers formatting/lint/type checks.
- Browser tests use unique IndexedDB database names and close/delete them after each test; keep asset/object-URL cleanup deterministic when adding cases.
