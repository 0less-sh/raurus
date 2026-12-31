# Roadmap

Unscheduled future recommendations for Raurus. Items here are not v1 commitments; move them into an ADR and implementation plan only when scheduled. Groups are ordered from foundational dependencies to later follow-ups; work top to bottom. Last updated: 2026-12-31.

Related: [ADR-0003](adr/0003-raurus-admin-surface.md), [ADR-0004](adr/0004-browser-password-recovery.md), [ADR-0005](adr/0005-draft-published-page-snapshots.md), [ADR-0006](adr/0006-drawer-position-modes-and-controls.md), [ADR-0007](adr/0007-client-side-dashboard-editing.md), [ADR-0008](adr/0008-browser-editing-without-server.md), [ADR-0009](adr/0009-separate-browser-framework-adapters.md), [ADR-0010](adr/0010-dynamic-paths-and-i18n.md), [ADR-0011](adr/0011-separate-raurus-ui-theme.md), [owner onboarding research](research/owner-onboarding-login-edit-mode.md), [browser editing research](research/browser-editing-without-server.md), [dynamic paths and i18n research](research/dynamic-paths-and-i18n.md), [integrations](integrations/README.md).

## 1. Shared foundations

Extract seams, extend adapters, and close integration and deployment gaps that later work depends on.

Framework work order: shared core runtime contracts and helpers → `PageStore` + shared placeholder validation → framework-neutral Page client → Vue server-backed page parity → shared Browser binding and framework migration → Svelte and Solid bindings → meta-framework integrations.

- [x] Research dynamic path support and Page identity: how parameterized routes, i18n locale paths, and path rewrites map to normalized Page ids consistently across the server, framework adapters, Browser editing, and admin links. See [research](research/dynamic-paths-and-i18n.md#dynamic-paths-and-page-identity).
- [x] Research and define an i18n integration interface for existing libraries such as Paraglide, next-intl, i18next, and similar, covering locale detection, localized path/URL resolution and link generation, and UI copy localization while staying compatible with Page identity, path rewrites, Browser editing, admin routes, and framework/meta-framework adapters. See [research](research/dynamic-paths-and-i18n.md#i18n-integration-interface).
- [x] Move framework-neutral runtime contracts and helpers into `@raurus/core` (browser pathname subscription store, editable text tag enum/list, context and placeholder-registry types/factory, `RaurusOptions` compaction, placeholder equality/map helpers, rendered initial attribute merge, and dev detection) so framework bindings do not duplicate them. Keep core free of fetch and persistence; DOM/browser helpers belong in browser-safe subpaths. This is independent of the PageStore seam but must land before the shared Page client, Browser binding, and framework migrations below.
- [x] Extract the shared `PageStore` seam for HTTP and browser adapters. Prerequisite for the shared server-backed Page client below.
- [x] Share placeholder shape/URL validation rules with `@raurus/server`. Prerequisite for shared Page client parsing and Browser/server validation parity.
- [x] Support custom `basePath`, i18n, and path rewrite handling in Page id normalization when needed. See [ADR-0010](adr/0010-dynamic-paths-and-i18n.md) and [research](research/dynamic-paths-and-i18n.md#recommended-interface-shape).
- [x] Add optional i18n library integration adapters (`@raurus/paraglide`, `@raurus/next-intl`, and `@raurus/i18next`), built on `@raurus/core/page-paths` locale policies and kept in dedicated adapter packages separate from Raurus core packages. Apps install the adapter package for their library without declaring or importing `@raurus/core` directly; adapters consume the library's routing/language config, do not own locale detection, routing, redirects, or content translation, and keep Raurus interface copy English-only.
- [ ] Adopt `better-auth/minimal` exports and replace Kysely with a Drizzle client for all SQL-based storage, including schema migrations; research how non-SQL drivers such as MongoDB fit (`better-auth/minimal` ships Better Auth without the Kysely client or code).
- [ ] Expand database/storage adapter coverage and automated schema migration helpers.
- [ ] Add admin route mounting helpers for frameworks where the configured admin prefix collides with file-system routing conventions.
- [x] Extract the framework-neutral server-backed Page client/session controller from React `useRaurusPage` (published/draft loading, session auth refresh, debounced serialized saves, dirty state, Publish, image upload, navigation/leave guards) into `@raurus/client` (`createPageClient`, `resolvePageTarget`); keep `@raurus/core` free of fetch and persistence. Depends on the `PageStore` seam and shared placeholder validation, both now in `@raurus/client` and `@raurus/core/placeholders`.
- [ ] Extract the framework-neutral Browser editing controller-to-provider binding from `useRaurusBrowser`/`RaurusBrowserProvider` into `@raurus/browser` (page id resolution with `pagePaths`/`locale`, provider props/state, clear generation, error normalization, and defaults), and record the final seam in ADR-0009. Depends on the core runtime contracts. Vue and React browser adapters currently duplicate this binding shell; server-backed Page client extraction is done.
- [ ] Migrate React (`@raurus/react`, `@raurus/browser-react`) and Vue (`@raurus/vue`, `@raurus/browser-vue`) onto the shared Browser binding once extracted; remove duplicate implementations and use existing React/Vue tests as behavior proof before adding another framework. Core runtime contracts, shared Placeholder validation, the Page client, and server-backed React/Vue hooks are already migrated; Browser editing binding extraction remains.
- [x] Add Vue server-backed page client and session-binding parity with `useRaurusPage`/`RaurusPageProvider`: Vue wraps the shared `@raurus/client` Page client; a Vue server example and E2E app remain follow-up work. Svelte and Solid parity follows only after their framework bindings exist and the shared seams are proven.
- [x] Implement and document the Vue framework binding (`@raurus/vue`) and opt-in Browser editing adapter (`@raurus/browser-vue`), with the [`examples/vue-no-server`](../examples/vue-no-server) Browser editing example, Storybook stories, unit tests, and E2E coverage. Svelte and Solid bindings remain future framework work.
- [ ] Add Svelte and Solid framework bindings (`@raurus/svelte`/`@raurus/browser-svelte`, `@raurus/solid`/`@raurus/browser-solid`) as thin reactive adapters over the shared controllers and core contracts, with Storybook stories, unit tests, no-server examples, E2E coverage, and integration tracking; do not fork shared state machines per framework.
- [ ] Research meta-framework integrations for those bindings and other frameworks: Nuxt, SvelteKit, SolidStart, Astro, and similar, including Page snapshot loaders and admin route integration.
- [ ] Lazy-load editor overlays and their bundles only for owner sessions to reduce visitor payload.
- [ ] Add static/ISR deployment guidance and helpers for session-aware launchers without leaking owner chrome into shared caches.

## 2. Content and dashboard operations

Build on the shared seams, validation, Page id normalization, and adapter coverage above.

- [ ] Add page management beyond the derived page list: creating/deleting/renaming page metadata or namespaces.
- [ ] Add one-time Page id migration/export-import tooling when a deployment changes `basePath`, locale Page identity policy, or canonical routes, including SQL/Mongo Draft/Published rows, asset metadata, and Browser IndexedDB records.
- [ ] Add an asset library with listing, replacement cleanup, pending-upload garbage collection, and deletion controls.
- [ ] Add draft-asset access control: gate the asset proxy route by published-snapshot references, or promote assets on publish with private draft storage, signed preview URLs, and publish-only `publicUrl` (v1 accepts unlisted draft UUIDs; see [server-side fetch research](research/server-side-data-fetch.md#draft-and-publish)).
- [ ] Add conflict handling for concurrent/multi-tab edits beyond last-write-wins (for example revision checks or merge prompts).
- [ ] Add preview tokens, rollback/history, and draft-only private assets.
- [ ] Add scheduled publishing and pre-publish content validation.
- [ ] Research and add scheduled content sessions: named, time-windowed content variants managed from the Dashboard that show chosen Placeholder content for selected Pages during a picked start/end period (for example, an event or campaign name). Keep them distinct from scheduled publishing, Owner auth sessions, and edit sessions.
  - **Backend and rendering:** model named sessions with start/end date-times and explicit timezone semantics, per-session Placeholder values separate from Draft and Published page content, active-session resolution for public reads and Page snapshots (fallback to Published content for unset Placeholders, precedence for overlapping sessions), cache/ISR behavior and invalidation at window boundaries, and validation/preview interactions.
  - **Dashboard:** create, edit, list, and delete sessions; set the session/event name and date/time period; choose affected Pages/Placeholders and edit their session content; show active, upcoming, and past state.
  - **Drawer:** pick which session or current/default content is being edited and persist changes to that target, with a clear target indicator; define how Edit mode previews a running or selected session.
  - **Override semantics:** editing current/default content while a scheduled session is running overrides the displayed scheduled content; make that behavior explicit (for example, a warning or confirmation) and resolve precedence/conflict handling before implementation.
  - **Open questions:** decide session scope (per-Page vs multi-Page), whether session content needs its own Draft/Published or activates directly when saved, and whether Browser editing or other framework adapters (for example Svelte/Solid) are in scope.

## 3. On-page editing UX

Extend the editing experience after the content operations and history work above.

- [ ] Add Drawer layout presets or docking options beyond auto and draggable position modes.
- [ ] Give the editable text field in the Drawer its own simple rich text editor (dedicated editing surface and basic formatting controls).
- [x] Let owners enter Edit mode by double-clicking an Editable field in view mode and exit with Escape while keeping the owner session (closing an open Drawer menu first).
- [x] Add separate light/dark Raurus UI theme switching for the Drawer and Admin Dashboard, independent from app-owned Site themes (see [ADR-0011](adr/0011-separate-raurus-ui-theme.md)).
- [ ] Add optional persistent Edit mode per owner session/tab, authenticated deep links, and additional keyboard shortcuts for entering/exiting.
- [ ] Add explicit-only Save mode (edits currently autosave).
- [ ] Add undo/redo or change history.
- [ ] Research multifield list editable content: a container component whose list items have developer-defined fields (for example, a User card item with text `username`, text `email`, and link `linkedinUrl` fields), with a Standard Schema-compatible validation library specifying fields for type safety and add-item validation.
  - **Backend:** storage and validation shape for item lists, Draft/Published page and Publish behavior, Browser editing support, and SSR/Page snapshot data.
  - **Client:** core and framework binding APIs for defining item fields, rendering items, mirroring edits, and handling validation errors.
  - **Drawer and Dashboard UX:** item list controls (adding, removing, reordering, and selecting items) and item field forms and validation errors in both surfaces.
- [ ] Add more on-page workflows that are not simple Placeholder replacement, once Dashboard scope grows.

## 4. Browser editing follow-ups (`@raurus/browser`)

Build on the shared persistence and validation seams, conflict handling, and asset lifecycle work above (see [ADR-0008](adr/0008-browser-editing-without-server.md) and [research](research/browser-editing-without-server.md)).

- [ ] Add export/import of Browser content and Browser assets.
- [ ] Add storage persistence requests (`navigator.storage.persist`).
- [ ] Add dev-time persistence into project files.
- [ ] Add multi-tab conflict/sync handling.
- [ ] Add server sync and asset-upload migration.

## 5. Identity, access, and administration

Harden accounts and sessions before expanding roles, custom admin pages, and hosted operations.

- [ ] Add login and recovery options beyond email password reset: recovery codes for deployments without email delivery, magic-link login, OAuth/social providers, passkey-first onboarding, and MFA.
- [ ] Add active-session management and audit logs.
- [ ] Support additional owner/editor roles, invitations, ownership transfer, and per-page permissions.
- [ ] Add app branding, white-labeling, or headless component APIs for framework-owned setup/login/dashboard pages when the built-in admin surface is too rigid.
- [ ] Provide a Raurus-hosted account service for teams that do not want to operate auth infrastructure.

## 6. Documentation and releases

Keep the public docs and release path in step.

- [ ] Revisit package API reference and per-package-version documentation with a Fumadocs-native approach (there is no standalone generator or API reference for now), then add a version selector and publish docs per released `@raurus/*` package version. The site is deployed to GitHub Pages only when Changesets publishes packages.
