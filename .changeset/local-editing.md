---
"@raurus/local": minor
"@raurus/core-ui": minor
"@raurus/react": minor
---

Add browser-local editing with IndexedDB persistence:

- New `@raurus/local` package: `createLocalRaurusController` is the headless local editing controller (IndexedDB Draft/Published maps, Local asset object URLs, validation, Capture filtering, debounced/flushed Draft saves, Publish/no-op, Launcher cues, `flush`/`clear`/`dispose`, errors); `connectLocalRaurus` adapts it to `<raurus-provider>` DOM events/properties and `createIndexedDbLocalStore` provides the lower-level `LocalPageStore` adapter over `raurus-local` (`pages` + `assets`, transactional Draft saves, atomic Publish copy, asset cleanup, `LocalStorageError`); `normalizeLocalPageId` shares Page identity rules. `LOCAL_ASSET_URL_PREFIX` (`local-asset:`) is the persisted image identity; temporary `blob:` URLs are never persisted. Defaults include 400 ms debounce, 10 MiB image limit, png/jpeg/webp/gif/avif types, `raurus-local` database, and local Drawer hint copy; local editing defaults `canEdit: true` because it has no Owner/auth boundary.
- `@raurus/core-ui`: add `hasAdminSurface` (default true; false hides the Drawer Dashboard link and logout form) and `drawerHint` (default exported `DEFAULT_DRAWER_HINT`) options plus matching `RaurusState` fields (`hasAdminSurface`, `drawerHint`) and Drawer sync/copy handling. `@raurus/react` forwards both options, re-exports `DEFAULT_DRAWER_HINT`, adds `useRaurusLocal`/`RaurusLocalProvider` local editing bindings backed by `@raurus/local`, and depends on `@raurus/local`.
- Browser-local examples: `examples/plain-html-no-server` uses `@raurus/local` for Draft/Published persistence, image blobs/object URLs, validation, local Drawer copy, hidden admin controls, and clear; `examples/react-no-server` uses `@raurus/react` components with `useRaurusLocal`, React `StrictMode`, and `local.clear()`. The plain HTML example no longer hard-codes `localStorage` or data-URL storage, and the old `examples/plain-html-with-server` example is removed. Docs, `CONTEXT.md`, ADR-0008, research status, and roadmap follow-ups updated.
