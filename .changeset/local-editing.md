---
"@raurus/local": minor
"@raurus/core-ui": minor
"@raurus/react": minor
---

Add browser-local editing with IndexedDB persistence:

- New `@raurus/local` package: `connectLocalRaurus` wires a `<raurus-provider>` to IndexedDB Draft/Published snapshots and image blobs, resolves Local assets through session-cached object URLs, validates Placeholder shapes and safe URL schemes, ignores Capture, debounces and flushes Draft saves, implements local Publish/no-op and Launcher cues, supports `flush`/`clear`/`disconnect`, and reports storage/load/save/publish errors. `createIndexedDbLocalStore` provides the lower-level `LocalPageStore` adapter (transactional Draft saves, atomic Publish copy, asset store, orphan asset cleanup, `LocalStorageError`), and `normalizeLocalPageId` shares Page identity rules. `LOCAL_ASSET_URL_PREFIX` (`local-asset:`) is the persisted image identity; temporary `blob:` URLs are never persisted. Defaults include 400 ms debounce, 10 MiB image limit, png/jpeg/webp/gif/avif types, `raurus-local` database, and local Drawer hint copy; local editing defaults `canEdit: true` because it has no Owner/auth boundary.
- `@raurus/core-ui`: add `hasAdminSurface` (default true; false hides the Drawer Dashboard link and logout form) and `drawerHint` (default exported `DEFAULT_DRAWER_HINT`) options plus matching `RaurusState` fields (`hasAdminSurface`, `drawerHint`) and Drawer sync/copy handling. `@raurus/react` forwards both options and re-exports `DEFAULT_DRAWER_HINT`.
- `examples/plain-html-no-server` now uses `@raurus/local` for Draft/Published persistence, image blobs/object URLs, validation, local Drawer copy, hidden admin controls, and clear; the example no longer hard-codes `localStorage` or data-URL storage. Docs, `CONTEXT.md`, ADR-0008, research status, and roadmap follow-ups updated.
