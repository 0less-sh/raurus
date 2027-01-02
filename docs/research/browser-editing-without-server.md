# Browser editing without a server

> **Status (2026-12-26): implemented; updated 2026-12-31.** Browser editing ships as `@raurus/browser` (IndexedDB **Draft**/**Published page** persistence, **Browser asset** blobs + object URLs, `createBrowserRaurusController`, and `connectBrowserRaurus`), with `@raurus/core` Admin-surface capability + Drawer hint copy, `useRaurusBrowser`/`RaurusBrowserProvider` bindings in `@raurus/browser-react` and `@raurus/browser-vue`, and `examples/plain-html-no-server` + `examples/react-no-server` + `examples/vue-no-server` using the packages. The shared `PageStore`/`createBrowserPageStore` seam and shared Placeholder validation landed 2026-12-31 in `@raurus/client` and `@raurus/core/placeholders`. The decision and shipped behavior are in [ADR-0008](../adr/0008-browser-editing-without-server.md); this note remains the research record. Export/import, dev-time file persistence, multi-tab sync, server sync and asset migration, and storage persistence requests remain follow-ups; custom `basePath`/i18n Page ids now follow [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md).
>
> Related: [ADR-0001](../adr/0001-framework-agnostic-ui-sdk-web-components.md), [ADR-0002](../adr/0002-fetch-first-backend-server.md), [ADR-0003](../adr/0003-raurus-admin-surface.md), [ADR-0005](../adr/0005-draft-published-page-snapshots.md), [ADR-0008](../adr/0008-browser-editing-without-server.md), [ADR-0009](../adr/0009-separate-browser-framework-adapters.md), [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md), [roadmap](../roadmap.md).

Question: should `@raurus/core` be separated from the API client so Raurus can edit **Editable fields** without `@raurus/server`, persisting in browser storage with IndexedDB and resolving imported images with `URL.createObjectURL`? Does that feature make sense, and for what use cases?

## Vocabulary

The provisional vocabulary proposed during research was accepted into [CONTEXT.md](../../CONTEXT.md) by [ADR-0008](../adr/0008-browser-editing-without-server.md), which now holds the canonical definitions of **Browser editing**, **Browser content**, and **Browser asset**. ADR-0008 models both **Draft** and **Published page** values in browser storage and explicitly has no **Owner** or **Admin surface**.

## Current state at research time (before implementation)

> These findings describe the pre-implementation state that motivated ADR-0008. Since implementation, the Drawer/Launcher capability and copy gaps below are resolved by `hasAdminSurface`/`drawerHint`, placeholder validation lives in `@raurus/core/placeholders` with browser-asset checks in `@raurus/browser`, browser storage lives in `@raurus/browser`, and the shared HTTP/browser editing session/`PageStore` seam is implemented in `@raurus/client` (`createPageClient`, `createHttpPageStore`, `createBrowserPageStore`). React and Vue Browser editing bindings live in `@raurus/browser-react` and `@raurus/browser-vue`.

- `@raurus/core` is already free of HTTP and page-content persistence. Its only runtime dependencies are `@ui-sdk/core` and `@ui-sdk/web`; it has no `fetch`, content API paths, React, or `@raurus/server` imports. It uses browser `localStorage` only for Drawer presentation preferences (position mode, pinned position, and size), guarded when storage is unavailable.
- At research time the HTTP client lived in `packages/react/src/hooks/use-raurus-page.ts`: published/Draft/snapshot loading, session checks (`GET {adminPath}/session` on load and on window focus/visibility), debounced save queue that `PUT`s drained placeholders sequentially with rollback, upload protocol, Publish, dirty tracking, Draft status checks, and flush hooks for exit, unmount, manual save, Publish, and framework navigation, plus a `beforeunload` dirty warning. Save and authorization error copy also assumes the Dashboard (“Open the dashboard in a new tab to sign in”). `RaurusPageProvider` binds that hook to `RaurusProvider`; framework providers pass server snapshots through it, and TanStack Start adds router blockers/flush registration. As of 2026-12-31 the state machine is `@raurus/client` `createPageClient`, wrapped by React and Vue `useRaurusPage`/`RaurusPageProvider`.
- `RaurusApi` in core is the **Provider**'s UI/control facade, not an API client. Content persistence enters core only through options and API calls:
  - `initialPlaceholders` seeds the **Placeholder store**, and `replacePlaceholders` swaps page content;
  - `onPlaceholderChange` observes edits (including **Capture**, which save wiring ignores by reason), while `onSave` and `onPublish` observe explicit actions;
  - `resolveImage(file)` resolves an imported image (defaults to a `FileReader` data URL);
  - `canEdit` and `enableEdit` gate **Edit capability** and **Edit mode**;
  - `dashboardUrl`, `saveStatus`, `publishable`, and `hasUnpublishedDraft` drive Drawer/Launcher admin controls and copy.
- The **Drawer** and **Launcher** still carried server-admin assumptions. The Drawer menu always contained the Dashboard link and a `<form method="post" action="${dashboardUrl}/logout">`; because `dashboardUrl` defaults to `/_raurus`, omitting it does not hide them. Drawer hint, close-title, status, and Publish copy assumed **Draft** and **Publish** (“Edits autosave as drafts; publish when ready”, “Exit edit mode (saves draft changes)”, “Draft saved”, “Published”, “Nothing to publish yet”). The **Launcher** cue was likewise hard-coded “Draft saved — publish to go live” when `hasUnpublishedDraft` is true. Even without `onPublish`, a browser Provider could surface “Draft saved” or “Nothing to publish yet” rather than neutral browser copy.
- Server placeholder validation (`PlaceholderDataSchema` and `isSafePlaceholderUrl` in `packages/server/src/placeholders.ts`) accepts scheme-less relative URLs, `http(s)`, and `data:image/*` for images (and relative URLs, `http(s)`, `mailto:`, and `tel:` for links), but rejects `blob:`; Browser asset references would also need translation before server save or Publish. `@raurus/core` only trusts `Data` at compile time and has no runtime placeholder validation.

## Verdict

No package split was needed to separate core from the API client: there is no API client inside core. ADR-0008 shipped **Browser editing** as an additive `@raurus/browser` adapter for browser authoring workflows (prototypes, demos, static previews, browser authoring), not as a replacement for the server-backed **Draft** / **Published page** and **Owner** model.

Beyond the browser adapter itself, two structural gaps needed work:

1. **Drawer and Launcher capability cleanup** — shipped in ADR-0008: `hasAdminSurface` hides the Dashboard link and logout form, and `drawerHint` supplies browser copy. This needed an explicit capability rather than omitting `dashboardUrl`, which falls back to `/_raurus`.
2. A **persistence seam** so HTTP and IndexedDB backends share the editing-session state machine — originally deferred by ADR-0008; implemented 2026-12-31. `@raurus/client` now owns `PageStore` and `createPageClient`/`createHttpPageStore`, and `@raurus/browser` adapts browser storage with `createBrowserPageStore`. Shared Placeholder shape/URL validation lives in `@raurus/core/placeholders`.

## Use cases considered

These were the use cases considered when scoping **Browser editing**; ADR-0008 keeps it as an additive per-browser authoring/preview path rather than a replacement for server-backed publishing.

1. **Try-before-server, demos, Storybook, docs playgrounds** — editing works immediately without Better Auth, a database, or server storage; a strong “start in the browser, add a server when needed” adoption path, provided Browser content and Browser assets have an export or migration path.
2. **Static or Git-backed sites** — personal sites, docs, and landing pages on static hosting have no `/_raurus` server to mount. Useful only if edits can leave the browser (export/import content + assets, or dev-time persistence into source/content files) and be validated/applied on the way into the build.
3. **Offline or no-server authoring** — air-gapped machines, Electron/Tauri apps, kiosks, and prototypes with intentionally no backend. Requires export/import for backup because browser storage can be evicted. Desktop shells could later back the same `PageStore` seam with files or SQLite instead of IndexedDB.
4. **Development-time visual editing** — edit copy/images in the browser, persist through IndexedDB or a dev integration, then commit/build statically. IndexedDB alone cannot feed a build; an export or dev integration must write content/assets into project sources. Probably the strongest non-server authoring story.
5. **Offline-first drafts that sync to a server later** — possible eventually, but it needs conflict handling, asset upload/reference migration, and Draft-versus-server merge rules that are already deferred. The server rejects `blob:` and `browser-asset:` references. Do not build this first.

## Where it is not a fit / non-goals

- **Replacing Published page delivery.** IndexedDB is per-browser and per-origin; browser edits are invisible to visitors and other devices, so they cannot change the visitor-facing **Published page** or SSR/SSG output. **Browser content** loads asynchronously after authored/Published markup and can flash or shift layout unless the app gates rendering; keep Browser content out of SSR and shared caches.
- **Acting as an authorization boundary.** There is no **Owner** session in Browser editing. Enabling edit controls in a deployed static site lets each visitor edit their own browser copy; that is per-visitor personalization, not **Owner** editing. Gate dev-only editing with a build flag; gate intentional personalization explicitly.
- **Cloning the Admin surface.** Do not rebuild Setup, login, password recovery, Dashboard, or publish revisions for **Browser editing**; a browser adapter should stay a small save/load (and optional export/import) flow.
- **Trusting Browser content as durable.** IndexedDB can be evicted or fail (private/restricted contexts, quota), and object URLs die on reload; export/import or another durable copy is required for real authoring workflows. Surface storage failures instead of silently losing edits.
- **Treating Browser content as trusted input.** Server shape and URL checks do not run without `@raurus/server`, and text **Placeholder** content is applied as HTML; `@raurus/browser` validates stored and written shapes and safe URL schemes at its store/session boundary, but import/export, custom stores, and browser storage written by other code need their own validation, and exported content should be reviewable like source.

## Implemented shape (ADR-0008, amended by ADR-0009 and ADR-0010)

- `@raurus/core` remains pure UI/editing state (Drawer `localStorage` presentation/theme preferences remain the existing exception); shared Placeholder validation lives in `@raurus/core/placeholders`, and no `fetch` or IndexedDB was added. Drawer and Launcher capability/copy are driven by `hasAdminSurface` and `drawerHint` options, with server defaults preserved.
- `@raurus/browser` exports the headless `createBrowserRaurusController`, the `<raurus-provider>` DOM adapter `connectBrowserRaurus`, `createBrowserPageStore` for the shared `@raurus/client` `PageStore` seam, and `createIndexedDbBrowserStore` implementing `BrowserPageStore` over IndexedDB database `raurus-browser` (`pages` and `assets` stores). Pages key separate **Draft** and **Published page** values by resolved Page id (`pagePaths`/`locale` or explicit `pageId`); **Publish** atomically copies Draft to Published and no-ops (`false`) when equal; **Browser assets** are stored as blobs and referenced by stable `browser-asset:<id>` identities, with cached runtime object URLs translated at the save boundary. Stored and written shapes/URL schemes are validated; `canEdit` defaults to true because there is no **Owner** or **Admin surface**.
- `@raurus/browser-react` and `@raurus/browser-vue` provide `useRaurusBrowser`/`RaurusBrowserProvider` over the same controller and framework Provider APIs; `providerKey` remounts Provider children after `clear()` so authored markup is restored.
- Deferred follow-ups: export/import, dev-time file persistence, multi-tab conflict/sync handling, server sync/asset migration, and storage persistence requests.

### Image identity with `createObjectURL` + IndexedDB

An image needs durable identity separate from its runtime URL. A `blob:` URL is scoped to the document, dies on reload, and is rejected by server URL validation, so it must not be persisted as image identity or sent to the server.

The browser adapter owns this boundary, not core:

- Store imported image bytes in IndexedDB as a **Browser asset** under a stable asset id, recording content type/filename/size as needed for export and re-upload.
- Keep in-memory **Placeholder** data rendered with a cached object URL; persist a stable `browser-asset:<id>` reference at the save boundary. Store the blob before committing content that references it, and remove orphaned blobs only after content no longer references them.
- Keep one object URL per asset id for the page session, reuse it across loaded Published page and editable Draft content, substitute it into loaded placeholder data before rendering, and revoke it when no current content references the asset or when the provider/page disconnects. Fresh URLs for the same asset on separate loads would make equality comparisons falsely differ.
- Compare logical asset references rather than ephemeral blob URLs when deciding whether content differs between Browser Draft/Published representations or a server Published page. Comparing a Browser asset with a server URL needs a recorded upload/sync mapping, not URL equality.
- Ignore `onPlaceholderChange` events whose reason is `"capture"` when marking browser state dirty or persisting, matching `useRaurusPage`; never persist **Capture** values as Browser content overrides.
- Export/import must include blob bytes plus stable asset references, never `blob:` URLs or unresolvable browser asset references. If Browser content may later sync to a server, upload referenced blobs through the asset protocol and rewrite references to returned server URLs, which server validation accepts.

## Open questions and follow-ups

Resolved by ADR-0008: browser editing scope (additive per-browser authoring/preview), separate Browser Draft/Published page values, Publish no-op semantics, `@raurus/browser` package placement, `canEdit` default/no Owner boundary, Page id normalization, Drawer/Launcher capability options, object-URL cache/lifecycle, and storage error handling. Resolved by ADR-0010: custom `basePath`/rewrites/locale Page id resolution through `@raurus/core/page-paths` and `pagePaths`/`locale` options.

Still open:

- What export/import format is needed for static/Git-backed sites: content JSON plus asset files, a zip, HTML snapshot, or source/content-file writes through a dev integration? How are format versions, binary assets, validation of imported HTML/URLs, and Browser asset references handled?
- How should dev-time persistence into project files work for static/Git-backed sites, including validation and commit/build workflows?
- How are asset lifecycle and storage limits handled for durability and quota/eviction UX (optional `navigator.storage.persist()`; behavior when IndexedDB or object URLs are unavailable)?
- Is multi-tab behavior last-write-wins, or should cross-tab notification (for example `BroadcastChannel`) or revision checks sync/guard tabs? Is any server sync/asset-upload migration path expected later?
- ~~Should placeholder validation and URL rules be shared with `@raurus/server`, and should the shared HTTP/browser `PageStore` seam be extracted if contract/test duplication grows?~~ Resolved 2026-12-31: shared in `@raurus/core/placeholders` and `@raurus/client`.
- How do origin changes (localhost ports, preview domains) and per-origin storage affect stored content?
- What gating guidance should be documented for deployed static sites that enable Browser editing (build-time flag versus intentional per-visitor personalization), given there is no Owner or authorization boundary?
