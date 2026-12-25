# Local editing without a server

> **Status (2026-12-26): exploration only — not scheduled.** Revisit on a later branch before committing to implementation. Raurus domain vocabulary follows `CONTEXT.md`.
>
> Related: [ADR-0002](../adr/0002-fetch-first-backend-server.md), [ADR-0005](../adr/0005-draft-published-page-snapshots.md), [roadmap](../roadmap.md).

Question: should `@raurus/core-ui` be separated from the API client so Raurus can edit **Editable fields** without `@raurus/server`, persisting locally with IndexedDB and resolving imported images with `URL.createObjectURL`? Does that feature make sense, and for what use cases?

## Working vocabulary (proposed, not in `CONTEXT.md`)

These terms are provisional until an ADR accepts local editing. Until then, existing server-backed **Owner**, **Draft**, and **Published page** meanings in `CONTEXT.md` still apply.

- **Local editing**: editing **Placeholders** in a browser with no `@raurus/server` runtime, persisting content in browser storage (IndexedDB) and resolving imported images to object URLs. _Avoid_: serverless (ambiguous with serverless hosting), offline mode (offline is only one case), local mode (too vague).
- **Local content**: **Placeholder** values saved in browser storage by local editing. Call it a **Draft** or **Published page** only if the local adapter actually models both; otherwise use local content, not server page-version terms.
- **Local asset**: an image Blob stored in browser storage under a stable local asset id; its object URL is a runtime handle, not persisted identity.

## Current state

- `@raurus/core-ui` is already free of HTTP and storage dependencies. Its only runtime dependencies are `@ui-sdk/core` and `@ui-sdk/web`; it has no `fetch`, API paths, React, or `@raurus/server` imports.
- The HTTP client lives in `packages/react/src/hooks/use-raurus-page.ts`: published/Draft loading, session refresh (`GET {adminPath}/session`), debounced batched saves with rollback, upload protocol, publish, dirty tracking, and `beforeunload` flush. `RaurusPageProvider` binds that hook to `RaurusProvider`.
- `RaurusApi` in core-ui is the **Provider**'s UI/control facade, not an API client. All persistence already enters core-ui through options:
  - `initialPlaceholders` seeds the **Placeholder store**;
  - `onPlaceholderChange`, `onSave`, `onPublish` observe edits and explicit actions;
  - `resolveImage(file)` resolves an imported image (defaults to a `FileReader` data URL);
  - `canEdit` / `enableEdit` gate **Edit mode**;
  - `replacePlaceholders` swaps **Draft** / **Published page** data.
- The **Drawer** still carries server-admin assumptions: it always renders the Dashboard link and a `<form method="post" action="${dashboardUrl}/logout">`, and its status copy assumes “Draft saved”, “Published”, and “Nothing to publish yet”.
- Server image validation accepts `http(s)` URLs and `data:image/*` URLs only (`isSafeImageUrl` in `packages/server/src/placeholders.ts`), not `blob:`.

## Verdict

No package split is needed to separate core-ui from the API client: there is no API client inside core-ui. Local editing is a plausible additive capability, but it should be scoped to local authoring workflows (try-before-server, offline/static/dev), not as a replacement for the server-backed **Draft** / **Published page** and **Owner** model.

Two real gaps would need work:

1. Small **Drawer capability cleanup**: hide the Dashboard link and logout form (and allow local-appropriate status copy) when no Admin surface exists.
2. A **persistence seam** so HTTP and IndexedDB backends share the editing-session state machine instead of duplicating the logic inside `useRaurusPage`.

## Use cases that could justify it

1. **Try-before-server, demos, Storybook, docs playgrounds** — editing works immediately without Better Auth, a database, or storage; a strong “start local, add a server when needed” adoption path.
2. **Static or Git-backed sites** — personal sites, docs, and landing pages on static hosting have no `/_raurus` server to mount. Useful only if edits can leave the browser (export/import content + assets, or dev-time persistence into source/content files).
3. **Offline or local-only authoring** — air-gapped machines, Electron/Tauri apps, kiosks, and prototypes with intentionally no backend. Requires export/import for backup because browser storage can be evicted.
4. **Development-time visual editing** — edit copy/images locally, persist through IndexedDB or a dev integration, then commit/build statically. Probably the strongest non-server production story.
5. **Offline-first drafts that sync to a server later** — possible eventually, but it needs conflict handling, asset migration, and Draft-versus-server merge rules that are already deferred. Do not build this first.

## Where it is not a fit / non-goals

- **Replacing Published page delivery.** IndexedDB is per-browser and per-origin; local edits are invisible to visitors and other devices, so they cannot change the visitor-facing **Published page** or SSR output.
- **Acting as an authorization boundary.** There is no **Owner** session locally. Enabling edit controls in a deployed static site lets each visitor edit their own browser copy; that is per-visitor personalization, not Owner editing. Gate dev-only editing with a build flag; gate intentional personalization explicitly.
- **Cloning the Admin surface.** Do not rebuild Setup, login, password recovery, Dashboard, or publish revisions for local editing; a local adapter should stay a small save/load (and optional export/import) flow.
- **Trusting browser storage as durable.** IndexedDB can be evicted and object URLs die on reload; export/import or another durable copy is required for real authoring workflows.

## Proposed shape if revisited

Keep `@raurus/core-ui` pure UI/editing state. Do not add `fetch` or IndexedDB to it.

1. Make the Drawer's Dashboard/logout menu entries and publish-status copy capability-driven so local editing shows no dead admin controls.
2. Extract the transport-independent editing session from `useRaurusPage` behind a small `PageStore` interface (working sketch):
   - `loadPublished(pageId)` → placeholders, edit capability, optional unpublished-Draft hint;
   - `loadDraft(pageId)` when entering Edit mode (optional);
   - `savePlaceholder(pageId, id, data)` (or batch form matching existing rollback semantics);
   - `publish(pageId)` (optional);
   - `uploadImage(file, context)` (optional);
   - `checkSession()` (optional).
   The shared session keeps debounce, dirty queue, save status, flush-before-exit/navigation/unload, draft-vs-published equality, and image upload errors in one place.
3. Implement two adapters:
   - HTTP adapter: existing `useRaurusPage` fetch code moved behind `PageStore`;
   - IndexedDB adapter: no session endpoint, configurable edit capability, direct local saves (or separate local saved/published stores if desired), blob-backed image assets.
   `useRaurusPage` becomes the React binding over the shared session and adapter; `RaurusPageProvider` stays the same. A framework-agnostic module/package (for example `@raurus/client` or similar) would let non-React core-ui consumers use local editing without importing React.
4. A thin prototype does not need the full extraction: drive `RaurusProvider` directly with `canEdit`, `initialPlaceholders`, `onPlaceholderChange`, `onSave`, and `resolveImage` plus a small IndexedDB store. Extract the seam only if the mode proves useful.

### Image identity with `createObjectURL` + IndexedDB

`ImageContent.url` is currently the only image identity, and it is durable for server URLs or `data:` URLs. A `blob:` URL is not durable after reload and is rejected by server URL validation, so it must not be persisted as the image URL.

Handle this in the local adapter boundary, not in core-ui:

- Store the imported `Blob` in IndexedDB under a stable asset id.
- Keep in-memory **Placeholder** data rendered with a fresh `blob:` URL; persist a stable local asset reference (for example an id mapping or `local-asset:<id>` scheme) at the save boundary.
- On load, read the blob, call `createObjectURL`, substitute the URL into loaded placeholder data before rendering, and revoke URLs when replacing, removing, or unloading.
- Compare logical asset references rather than ephemeral blob URLs when deciding whether local content differs from a server Published page or another local saved representation.
- Ignore `onPlaceholderChange` events whose reason is `"capture"` when marking local state dirty, matching `useRaurusPage`.
- If local content may later sync to a server, plan how local blobs become uploaded assets and server URLs.

## Suggested experiment order

1. Add Drawer capability gating and prototype a local provider directly on core-ui options with IndexedDB + object-URL asset translation. Validate editing, reload persistence, image replace/remove, and save status on one static example or Storybook.
2. Decide whether local editing is dev-only or end-user-facing, and whether export/import or dev-time persistence into project files is required for real use.
3. If the prototype holds, extract the shared editing session + `PageStore` seam, add the IndexedDB adapter, and cover both adapters with tests.
4. Record an ADR and update `CONTEXT.md` vocabulary before shipping; ADR-0002 assumes a backend for editing content, and terms such as Owner, Edit capability, Draft, and Published Page currently have server-backed meanings.

## Open questions

- Is local editing **dev/preview-only**, a **static authoring/export workflow**, or intentionally end-user-facing (per-visitor customization)?
- What export/import format is needed for static/Git-backed sites: content JSON plus asset files, a zip, HTML snapshot, or source/content-file writes through a dev integration?
- Should local editing use direct saves or separate local saved/published stores? Which copy should the Drawer show?
- How are asset lifecycle and storage limits handled (object URL revocation, unused blob cleanup, browser quota/eviction, optional `navigator.storage.persist()`)?
- How are multi-page keys normalized (matching server Page identity: normalized pathname, ignoring query/hash/trailing slash)?
- Is multi-tab behavior last-write-wins, and is any server sync/migration path expected later?
- Package placement and public surface for a shared session/store: separate framework-agnostic package versus module re-exported through `@raurus/react`.
