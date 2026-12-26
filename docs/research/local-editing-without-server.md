# Local editing without a server

> **Status (2026-12-26): implemented.** Local editing ships as `@raurus/local` (IndexedDB Draft/Published persistence, Local asset blobs + object URLs, `createLocalRaurusController`, and `connectLocalRaurus`), with `@raurus/core-ui` Admin-surface capability + Drawer hint copy, React `useRaurusLocal`/`RaurusLocalProvider` bindings, and `examples/plain-html-no-server` + `examples/react-no-server` using the package. The decision and shipped behavior are in [ADR-0008](../adr/0008-local-editing-without-server.md); this note remains the research record. Export/import, dev-time file persistence, multi-tab sync, and extracting a shared HTTP/local `PageStore` seam remain follow-ups.
>
> Related: [ADR-0001](../adr/0001-framework-agnostic-ui-sdk-web-components.md), [ADR-0002](../adr/0002-fetch-first-backend-server.md), [ADR-0003](../adr/0003-raurus-admin-surface.md), [ADR-0005](../adr/0005-draft-published-page-snapshots.md), [ADR-0008](../adr/0008-local-editing-without-server.md), [roadmap](../roadmap.md).

Question: should `@raurus/core-ui` be separated from the API client so Raurus can edit **Editable fields** without `@raurus/server`, persisting locally with IndexedDB and resolving imported images with `URL.createObjectURL`? Does that feature make sense, and for what use cases?

## Working vocabulary (proposed, not in `CONTEXT.md`)

These terms are provisional until an ADR accepts local editing. Until then, existing server-backed **Owner**, **Draft**, and **Published page** meanings in `CONTEXT.md` still apply.

- **Local editing**: editing **Placeholders** in a browser with no `@raurus/server` runtime, persisting **Local content** in browser storage (IndexedDB) and resolving imported images to object URLs. _Avoid_: serverless (ambiguous with serverless hosting), offline mode (offline is only one case), local mode (too vague).
- **Local content**: **Placeholder** values saved in browser storage by local editing. Call it a **Draft** or **Published page** only if the local adapter actually models both; otherwise use local content, not server page-version terms.
- **Local asset**: an image Blob stored in browser storage under a stable local asset id; its object URL is a runtime handle, not persisted identity.

## Current state

- `@raurus/core-ui` is already free of HTTP and page-content persistence. Its only runtime dependencies are `@ui-sdk/core` and `@ui-sdk/web`; it has no `fetch`, content API paths, React, or `@raurus/server` imports. It uses browser `localStorage` only for Drawer presentation preferences (position mode, pinned position, and size), guarded when storage is unavailable.
- The HTTP client lives in `packages/react/src/hooks/use-raurus-page.ts`: published/Draft/snapshot loading, session checks (`GET {adminPath}/session` on load and on window focus/visibility), debounced save queue that `PUT`s drained placeholders sequentially with rollback, upload protocol, Publish, dirty tracking, Draft status checks, and flush hooks for exit, unmount, manual save, Publish, and framework navigation, plus a `beforeunload` dirty warning. Save and authorization error copy also assumes the Dashboard (“Open the dashboard in a new tab to sign in”). `RaurusPageProvider` binds that hook to `RaurusProvider`; framework providers pass server snapshots through it, and TanStack Start adds router blockers/flush registration.
- `RaurusApi` in core-ui is the **Provider**'s UI/control facade, not an API client. Content persistence enters core-ui only through options and API calls:
  - `initialPlaceholders` seeds the **Placeholder store**, and `replacePlaceholders` swaps page content;
  - `onPlaceholderChange` observes edits (including **Capture**, which save wiring ignores by reason), while `onSave` and `onPublish` observe explicit actions;
  - `resolveImage(file)` resolves an imported image (defaults to a `FileReader` data URL);
  - `canEdit` and `enableEdit` gate **Edit capability** and **Edit mode**;
  - `dashboardUrl`, `saveStatus`, `publishable`, and `hasUnpublishedDraft` drive Drawer/Launcher admin controls and copy.
- The **Drawer** and **Launcher** still carry server-admin assumptions. The Drawer menu always contains the Dashboard link and a `<form method="post" action="${dashboardUrl}/logout">`; because `dashboardUrl` defaults to `/_raurus`, omitting it does not hide them. Drawer hint, close-title, status, and Publish copy assume **Draft** and **Publish** (“Edits autosave as drafts; publish when ready”, “Exit edit mode (saves draft changes)”, “Draft saved”, “Published”, “Nothing to publish yet”). The **Launcher** cue is likewise hard-coded “Draft saved — publish to go live” when `hasUnpublishedDraft` is true. Even without `onPublish`, a local provider can surface “Draft saved” or “Nothing to publish yet” rather than neutral local copy.
- Server placeholder validation (`PlaceholderDataSchema` and `isSafePlaceholderUrl` in `packages/server/src/placeholders.ts`) accepts scheme-less relative URLs, `http(s)`, and `data:image/*` for images (and relative URLs, `http(s)`, `mailto:`, and `tel:` for links), but rejects `blob:`; local asset references would also need translation before server save or Publish. Core-ui only trusts `Data` at compile time and has no runtime placeholder validation.

## Verdict

No package split is needed to separate core-ui from the API client: there is no API client inside core-ui. Local editing is a plausible additive capability, but it should be scoped to local authoring workflows (try-before-server, offline/static/dev), not as a replacement for the server-backed **Draft** / **Published page** and **Owner** model.

Beyond the local adapter itself, two structural gaps would need work:

1. **Drawer and Launcher capability cleanup**: hide the Dashboard link and logout form when no Admin surface exists, and allow local-appropriate status, hint, close, Publish, and Launcher copy. This needs an explicit capability rather than omitting `dashboardUrl`, which falls back to `/_raurus`.
2. A **persistence seam** so HTTP and IndexedDB backends share the editing-session state machine instead of duplicating the logic inside `useRaurusPage`, without leaking HTTP authorization/admin copy, losing snapshot seeding, or bypassing existing flush and loading/error behavior.

## Use cases that could justify it

1. **Try-before-server, demos, Storybook, docs playgrounds** — editing works immediately without Better Auth, a database, or server storage; a strong “start local, add a server when needed” adoption path, provided local content and assets have an export or migration path.
2. **Static or Git-backed sites** — personal sites, docs, and landing pages on static hosting have no `/_raurus` server to mount. Useful only if edits can leave the browser (export/import content + assets, or dev-time persistence into source/content files) and be validated/applied on the way into the build.
3. **Offline or local-only authoring** — air-gapped machines, Electron/Tauri apps, kiosks, and prototypes with intentionally no backend. Requires export/import for backup because browser storage can be evicted. Desktop shells could later back the same `PageStore` seam with files or SQLite instead of IndexedDB.
4. **Development-time visual editing** — edit copy/images locally, persist through IndexedDB or a dev integration, then commit/build statically. IndexedDB alone cannot feed a build; an export or dev integration must write content/assets into project sources. Probably the strongest non-server authoring story.
5. **Offline-first drafts that sync to a server later** — possible eventually, but it needs conflict handling, asset upload/reference migration, and Draft-versus-server merge rules that are already deferred. The server rejects `blob:` and local asset references. Do not build this first.

## Where it is not a fit / non-goals

- **Replacing Published page delivery.** IndexedDB is per-browser and per-origin; local edits are invisible to visitors and other devices, so they cannot change the visitor-facing **Published page** or SSR/SSG output. Local content loads asynchronously after authored/Published markup and can flash or shift layout unless the app gates rendering; keep local overrides out of SSR and shared caches.
- **Acting as an authorization boundary.** There is no **Owner** session locally. Enabling edit controls in a deployed static site lets each visitor edit their own browser copy; that is per-visitor personalization, not Owner editing. Gate dev-only editing with a build flag; gate intentional personalization explicitly.
- **Cloning the Admin surface.** Do not rebuild Setup, login, password recovery, Dashboard, or publish revisions for local editing; a local adapter should stay a small save/load (and optional export/import) flow.
- **Trusting browser storage as durable.** IndexedDB can be evicted or fail (private/restricted contexts, quota), and object URLs die on reload; export/import or another durable copy is required for real authoring workflows. Surface storage failures instead of silently losing edits.
- **Treating local content as trusted input.** Server shape and URL checks do not run without `@raurus/server`, and text **Placeholder** content is applied as HTML; local import/export and IndexedDB reads need their own validation, and exported content should be reviewable like source.

## Proposed shape if revisited

Keep `@raurus/core-ui` pure UI/editing state (Drawer `localStorage` preferences remain the existing exception). Do not add `fetch` or IndexedDB to it.

1. Make the Drawer and Launcher capability- and copy-driven: hide Dashboard/logout entries when no Admin surface exists, allow neutral save/non-Publish copy (statuses, hint, close title, launcher cue), and ensure a missing Publish action does not imply unpublished Draft state.
2. Extract the transport-independent editing session from `useRaurusPage` behind a small `PageStore` interface (working sketch; keep names page-version-neutral where an adapter does not model Draft/Published):
   - `loadPage(pageId)` → initial rendered content, **Edit capability**, and an optional unpublished-Draft hint (HTTP: Published GET + session check);
   - `loadEditableContent(pageId)` when entering Edit mode (optional; HTTP: Draft GET);
   - `savePlaceholder(pageId, id, data)` (single-placeholder or ordered-batch form with the existing rollback contract);
   - `publish(pageId)` (optional; only when an adapter models separate published and editable content);
   - `uploadImage(file, context)` (optional; context carries `pageId` and selected placeholder id);
   - `checkSession()` (optional; HTTP focus/visibility refresh).
   The shared session keeps debounce, dirty queue/rollback, save status, flush-before-exit/navigation/unmount and the `beforeunload` warning, Draft-versus-Published equality (or no publish state when `publish` is absent), image upload errors, and **Capture** filtering. Keep server-snapshot seeding (`initialSnapshot`) as a no-load path, and keep HTTP-specific session-expiry handling and admin-surface error copy in the HTTP adapter/policy. A direct-save local adapter with no `publish` should treat its single local-content snapshot as displayed and editable content and show neither Publish nor an unpublished-change cue; an adapter that models local saved and published stores supplies `publish` and appropriate local copy.
3. Implement two adapters:
   - HTTP adapter: existing `useRaurusPage` fetch code moved behind `PageStore`, preserving snapshot, Draft-status, session-refresh, error, and flush behavior;
   - IndexedDB adapter: no session endpoint, configurable **Edit capability**, direct local saves or separate local saved/published stores, blob-backed image assets, and explicit storage load/write errors (unavailable IndexedDB, quota).
   `useRaurusPage` becomes the React binding over the shared session and adapter (default HTTP), and `RaurusPageProvider` stays the React entry point with existing options as defaults. A framework-agnostic module/package (for example `@raurus/client` or similar) would let non-React core-ui consumers use local editing without importing React.
4. A thin prototype does not need the full extraction: after the Drawer/Launcher capability changes, drive `RaurusProvider` directly with `canEdit`, `initialPlaceholders`, `onPlaceholderChange`, `onSave`, `resolveImage`, and neutral local Publish/copy states plus a small IndexedDB store. Load local content before mounting or through `replacePlaceholders`, and validate reload persistence, image replace/remove/revocation, edit-mode exit, navigation/unmount flush, and error status before extracting the seam.

### Image identity with `createObjectURL` + IndexedDB

`ImageContent.url` is currently the only image asset identity, and it is durable for server URLs or `data:` URLs. A `blob:` URL is scoped to the document, dies on reload, and is rejected by server URL validation, so it must not be persisted as the image URL or sent to the server.

Handle this in the local adapter boundary, not in core-ui:

- Store the imported `Blob` in IndexedDB under a stable asset id, recording content type/filename/size as needed for export and re-upload.
- Keep in-memory **Placeholder** data rendered with a fresh `blob:` URL; persist a stable local asset reference (for example an id mapping or `local-asset:<id>` scheme) at the save boundary. Store the blob before committing content that references it, and remove orphaned blobs only after content no longer references them.
- Keep one object URL per asset id for the page session (`Map<assetId, objectUrl>`), reuse it across loaded page and editable content, substitute it into loaded placeholder data before rendering, and revoke it when no current content references the asset or when the provider/page unloads. Fresh URLs for the same asset on separate loads would make equality comparisons falsely differ.
- Compare logical asset references rather than ephemeral blob URLs when deciding whether content differs between local saved/editable representations or a server Published page. Comparing a local asset with a server URL needs a recorded upload/sync mapping, not URL equality.
- Ignore `onPlaceholderChange` events whose reason is `"capture"` when marking local state dirty or persisting, matching `useRaurusPage`; never persist **Capture** values as local overrides.
- Export/import must include blob bytes plus stable asset references, never `blob:` URLs or unresolvable local references. If local content may later sync to a server, upload referenced blobs through the asset protocol and rewrite references to returned server URLs, which server validation accepts.

## Suggested experiment order

1. Add Drawer/Launcher capability gating (admin controls and neutral copy, including absent Publish) and prototype a local provider directly on core-ui options with IndexedDB + object-URL asset translation. Validate initial load/reload persistence, Capture versus overrides, editing, image replace/remove/revocation, navigation/unmount flush, and save/error status on one static example or Storybook.
2. Decide whether local editing is dev-only or end-user-facing, whether it uses direct saves or separate local saved/published stores, and whether export/import or dev-time persistence into project files is required for real use. Decide how local content loads into statically rendered pages without unwanted flash.
3. If the prototype holds, extract the shared editing session + `PageStore` seam, add the IndexedDB adapter, preserve `initialSnapshot` and framework provider behavior, and cover both adapters with tests.
4. Record an ADR and update `CONTEXT.md` vocabulary before shipping. ADR-0002, ADR-0003, and ADR-0005 assume server-backed editing/content and Owner/admin/Draft/Published semantics.

## Open questions

- Is local editing **dev/preview-only**, a **static authoring/export workflow**, or intentionally end-user-facing (per-visitor customization)? Should it ever run alongside `@raurus/server` (offline-first overlay/sync) or remain strictly no-server?
- What export/import format is needed for static/Git-backed sites: content JSON plus asset files, a zip, HTML snapshot, or source/content-file writes through a dev integration? How are format versions, binary assets, validation of imported HTML/URLs, and local asset references handled?
- Should local editing use direct saves or separate local saved/published stores? Which Drawer and Launcher copy/actions appear in each case (Publish is meaningless for direct saves)?
- How does local content load into statically rendered pages without SSR/hydration mismatch or a visible authored-to-local swap: client loading gate, provider fallback, `initialPlaceholders`/`replacePlaceholders`, or edit-mode-only overlay? Should local overrides display outside Edit mode in that browser?
- How are asset lifecycle and storage limits handled (object URL cache/revocation, unused blob cleanup, transactional write ordering, browser quota/eviction, optional `navigator.storage.persist()`)? What happens when IndexedDB or object URLs are unavailable or writes fail?
- How are multi-page keys normalized (matching server Page identity: decoded pathname with leading `/`, ignoring query/hash/trailing slash; custom `basePath`/i18n deferred)? How do origin changes (localhost ports, preview domains) and per-origin storage affect stored content?
- Is multi-tab behavior last-write-wins, or should cross-tab notification (for example `BroadcastChannel`) or revision checks sync/guard tabs? Is any server sync/migration path expected later?
- Package placement and public surface for a shared session/store: separate framework-agnostic package versus module re-exported through `@raurus/core-ui` or `@raurus/react`; how are Drawer/Launcher capability and copy options named; should placeholder validation and URL rules be shared with `@raurus/server`?
