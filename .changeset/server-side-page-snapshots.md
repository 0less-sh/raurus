---
"@raurus/server": minor
"@raurus/core-ui": minor
"@raurus/react": minor
"@raurus/tanstack-start": minor
"@raurus/vinext": minor
---

Add server-side page snapshots, draft/publish isolation, and framework adapters.

- `@raurus/server`: add `getPageSnapshot(request, pageId)` on `createRaurus` (authorized `page:read` + Better Auth session `canEdit` + session `Set-Cookie`), per-page published snapshots in memory/SQL/Mongo repositories with one-time bootstrap of existing Placeholder rows, `GET {path}/pages/{pageId}/draft` and `POST {path}/pages/{pageId}/publish` routes with `page:draft:read`/`page:publish` authorization operations, publish-time draft validation (allowed URL schemes and ready local assets), and write-time image/link URL scheme validation rejecting `javascript:`, `vbscript:`, and `data:text/html`.
- `@raurus/core-ui`: add `onPublish`, `canPublish`, `requestPublish`, `replacePlaceholders`, and the `published` save status; add a Publish action to the Drawer footer.
- `@raurus/react`: seed `useRaurusPage`/`RaurusPageProvider` from a serializable `initialSnapshot` without an initial client fetch, add explicit `pageId`, draft fetch on entering Edit mode, published reload on exit, publish flow, `flushSave`/`blockNavigation`/`registerFlush`/`onDirtyChange`, snapshot mismatch fallback, and `normalizePathname`.
- `@raurus/tanstack-start`: server snapshot loader for root route loaders with `Set-Cookie` forwarding and `RaurusStartProvider` with `useBlocker` flush-before-navigate.
- `@raurus/vinext`: server snapshot loader plus pathname middleware header helper and `RaurusVinextProvider`.
- Examples (`tstart`, `tstart-cf`, `vinext`) now load published snapshots on the server and publish edits explicitly.
