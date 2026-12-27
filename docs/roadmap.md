# Roadmap

Unscheduled future recommendations for Raurus. Items here are not v1 commitments; move them into an ADR and implementation plan only when scheduled. Groups are ordered from foundational dependencies to later follow-ups; work top to bottom. Last updated: 2026-12-28.

Related: [ADR-0003](adr/0003-raurus-admin-surface.md), [ADR-0004](adr/0004-browser-password-recovery.md), [ADR-0005](adr/0005-draft-published-page-snapshots.md), [ADR-0006](adr/0006-drawer-position-modes-and-controls.md), [ADR-0007](adr/0007-client-side-dashboard-editing.md), [ADR-0008](adr/0008-local-editing-without-server.md), [ADR-0009](adr/0009-separate-local-framework-adapters.md), [owner onboarding research](research/owner-onboarding-login-edit-mode.md), [local editing research](research/local-editing-without-server.md).

## 1. Shared foundations

Extract seams, extend adapters, and close integration and deployment gaps that later work depends on.

- [ ] Research dynamic path support and Page identity: how parameterized routes, i18n locale paths, and path rewrites map to normalized Page ids consistently across the server, framework adapters, Local editing, and admin links.
- [ ] Research and define an i18n integration interface for existing libraries such as Paraglide, next-intl, i18next, and similar, covering locale detection, localized path/URL resolution and link generation, and UI copy localization while staying compatible with Page identity, path rewrites, Local editing, admin routes, and framework/meta-framework adapters.
- [ ] Extract the shared `PageStore` seam for HTTP and local adapters.
- [ ] Share placeholder shape/URL validation rules with `@raurus/server`.
- [ ] Support custom `basePath`, i18n, and path rewrite handling in Page id normalization when needed.
- [ ] Adopt `better-auth/minimal` exports and replace Kysely with a Drizzle client for all SQL-based storage, including schema migrations; research how non-SQL drivers such as MongoDB fit (`better-auth/minimal` ships Better Auth without the Kysely client or code).
- [ ] Expand database/storage adapter coverage and automated schema migration helpers.
- [ ] Add admin route mounting helpers for frameworks where the configured admin prefix collides with file-system routing conventions.
- [ ] Add non-React server-backed page client and session-binding parity with `useRaurusPage`/`RaurusPageProvider` (core-ui already ships custom-element launcher, editable, and Drawer elements, and `@raurus/local` covers Local editing DOM wiring).
- [ ] Research support for additional framework bindings beyond React: Vue, Svelte, and Solid, including shared binding structure and Local editing adapters.
- [ ] Research meta-framework integrations for those bindings and other frameworks: Nuxt, SvelteKit, SolidStart, Astro, and similar, including Page snapshot loaders and admin route integration.
- [ ] Lazy-load editor overlays and their bundles only for owner sessions to reduce visitor payload.
- [ ] Add static/ISR deployment guidance and helpers for session-aware launchers without leaking owner chrome into shared caches.

## 2. Content and dashboard operations

Build on the shared seams, validation, Page id normalization, and adapter coverage above.

- [ ] Add page management beyond the derived page list: creating/deleting/renaming page metadata or namespaces.
- [ ] Add an asset library with listing, replacement cleanup, pending-upload garbage collection, and deletion controls.
- [ ] Add draft-asset access control: gate the asset proxy route by published-snapshot references, or promote assets on publish with private draft storage, signed preview URLs, and publish-only `publicUrl` (v1 accepts unlisted draft UUIDs; see [server-side fetch research](research/server-side-data-fetch.md#draft-and-publish)).
- [ ] Add conflict handling for concurrent/multi-tab edits beyond last-write-wins (for example revision checks or merge prompts).
- [ ] Add preview tokens, rollback/history, and draft-only private assets.
- [ ] Add scheduled publishing and pre-publish content validation.

## 3. On-page editing UX

Extend the editing experience after the content operations and history work above.

- [ ] Add Drawer layout presets or docking options beyond auto and draggable position modes.
- [ ] Give the editable text field in the Drawer its own simple rich text editor (dedicated editing surface and basic formatting controls).
- [ ] Add optional persistent Edit mode per owner session/tab, authenticated deep links, and keyboard shortcuts for entering/exiting.
- [ ] Add explicit-only Save mode (edits currently autosave).
- [ ] Add undo/redo or change history.
- [ ] Research multifield list editable content: a container component whose list items have developer-defined fields (for example, a User card item with text `username`, text `email`, and link `linkedinUrl` fields), with a Standard Schema-compatible validation library specifying fields for type safety and add-item validation.
  - **Backend:** storage and validation shape for item lists, Draft/Published page and Publish behavior, Local editing support, and SSR/Page snapshot data.
  - **Client:** core-ui and framework binding APIs for defining item fields, rendering items, mirroring edits, and handling validation errors.
  - **Drawer and Dashboard UX:** item list controls (adding, removing, reordering, and selecting items) and item field forms and validation errors in both surfaces.
- [ ] Add more on-page workflows that are not simple Placeholder replacement, once Dashboard scope grows.

## 4. Local editing follow-ups (`@raurus/local`)

Build on the shared persistence and validation seams, conflict handling, and asset lifecycle work above (see [ADR-0008](adr/0008-local-editing-without-server.md) and [research](research/local-editing-without-server.md)).

- [ ] Add export/import of Local content and Local assets.
- [ ] Add storage persistence requests (`navigator.storage.persist`).
- [ ] Add dev-time persistence into project files.
- [ ] Add multi-tab conflict/sync handling.
- [ ] Add server sync and asset-upload migration.

## 5. Identity, access, and administration

Harden accounts and sessions before expanding roles, custom admin pages, and hosted operations.

- [ ] Add login and recovery options beyond email password reset: recovery codes for deployments without email delivery, magic-link login, OAuth/social providers, passkey-first onboarding, and MFA.
- [ ] Add active-session management and audit logs.
- [ ] Support additional owner/editor roles, invitations, ownership transfer, and per-page permissions.
- [ ] Add theming, white-labeling, or headless component APIs for framework-owned setup/login/dashboard pages when the built-in admin surface is too rigid.
- [ ] Provide a Raurus-hosted account service for teams that do not want to operate auth infrastructure.

## Support matrix

Framework and meta-framework implementation tracking uses a capability catalog plus one target table instead of one column per feature. To add a capability, add its code to the catalog first, then add the code under the relevant status column for affected targets. To add a framework or meta-framework, add one target row; meta-framework targets inherit their base framework's capabilities. Keep package names and examples in the Evidence column.

Status legend: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

### Capabilities

All targets can consume `@raurus/core-ui` Web Components as the framework-agnostic baseline, so `core-ui` is not tracked per target.

| Code | Applies to | Meaning |
| --- | --- | --- |
| `binding` | Framework | Framework components and hooks over `@raurus/core-ui` |
| `local-editing` | Framework, baseline | Local editing adapter or DOM wiring over `@raurus/local` |
| `server-client` | Framework, baseline | Server-backed page client and session-binding parity with `useRaurusPage`/`RaurusPageProvider` |
| `snapshot-loader` | Meta-framework | Server Page snapshot loader and provider wiring |
| `admin-routing` | Meta-framework | Admin surface mounted through framework route conventions; shared mounting helpers remain roadmap work |

### Targets

| Target | Kind | Base | Implemented | Planned | Research | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| React | Framework | — | `binding`, `local-editing`, `server-client` | — | — | `@raurus/react`, `@raurus/local-react`, `examples/react-no-server` |
| Vue | Framework | — | — | — | `binding`, `local-editing`, `server-client` | — |
| Svelte | Framework | — | — | — | `binding`, `local-editing`, `server-client` | — |
| Solid | Framework | — | — | — | `binding`, `local-editing`, `server-client` | — |
| Plain HTML / Web Components | Baseline | — | `local-editing` | `server-client` | — | `@raurus/core-ui`, `@raurus/local`, `examples/plain-html-no-server` |
| Vinext / Next App Router | Meta-framework | React | `snapshot-loader`, `admin-routing` | — | — | `@raurus/vinext`, `examples/vinext` (`%5Fraurus` route) |
| TanStack Start (React) | Meta-framework | React | `snapshot-loader`, `admin-routing` | — | — | `@raurus/tstart-react`, `examples/tstart`, `examples/tstart-cf` (`[_]raurus` routes) |
| TanStack Start (Solid) | Meta-framework | Solid | — | — | `snapshot-loader`, `admin-routing` | — |
| Nuxt | Meta-framework | Vue | — | — | `snapshot-loader`, `admin-routing` | — |
| SvelteKit | Meta-framework | Svelte | — | — | `snapshot-loader`, `admin-routing` | — |
| SolidStart | Meta-framework | Solid | — | — | `snapshot-loader`, `admin-routing` | — |
| Astro | Meta-framework | Multiple / Web Components | — | — | `snapshot-loader`, `admin-routing` | — |

Notes: React server-backed support is exercised through the Vinext and TanStack Start examples; `examples/react-no-server` covers React Local editing. React meta-frameworks inherit `@raurus/local-react` Local editing support, but no dedicated meta-framework Local editing example exists yet. Admin routing for React meta-frameworks is demonstrated in their example routes; shared admin route mounting helpers remain roadmap work.
