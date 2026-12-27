# Roadmap

Unscheduled future recommendations for Raurus. Items here are not v1 commitments; move them into an ADR and implementation plan only when scheduled. Last updated: 2026-12-27.

Related: [ADR-0003](adr/0003-raurus-admin-surface.md), [ADR-0004](adr/0004-browser-password-recovery.md), [ADR-0005](adr/0005-draft-published-page-snapshots.md), [ADR-0006](adr/0006-drawer-position-modes-and-controls.md), [ADR-0007](adr/0007-client-side-dashboard-editing.md), [ADR-0008](adr/0008-local-editing-without-server.md), [ADR-0009](adr/0009-separate-local-framework-adapters.md), [owner onboarding research](research/owner-onboarding-login-edit-mode.md), [local editing research](research/local-editing-without-server.md).

## Admin and identity

- Additional owner/editor roles, invitations, ownership transfer, and per-page permissions.
- Additional login and recovery options beyond email password reset: recovery codes for deployments without email delivery, magic-link login, OAuth/social providers, passkey-first onboarding, MFA, active-session management, and audit logs.
- Raurus-hosted account service for teams that do not want to operate auth infrastructure.
- Theming, white-labeling, or headless component APIs for framework-owned setup/login/dashboard pages when the built-in admin surface is too rigid.

## Dashboard and content operations

- Asset library with listing, replacement cleanup, pending-upload garbage collection, and deletion controls.
- Page management beyond the derived page list: creating/deleting/renaming page metadata or namespaces.
- Preview tokens, rollback/history, and draft-only private assets.
- Draft-asset access control: gate the asset proxy route by published-snapshot references, or promote assets on publish with private draft storage, signed preview URLs, and publish-only `publicUrl` (v1 accepts unlisted draft UUIDs; see [server-side fetch research](research/server-side-data-fetch.md#draft-and-publish)).
- Conflict handling for concurrent/multi-tab edits beyond last-write-wins (for example revision checks or merge prompts).
- Scheduled publishing and pre-publish content validation.

## On-page editing UX

- Optional persistent Edit mode per owner session/tab, authenticated deep links, and keyboard shortcuts for entering/exiting.
- Explicit-only Save mode (edits currently autosave) and undo/redo or change history.
- Additional Drawer layout presets or docking options beyond auto and draggable position modes.
- Lazy-loading editor overlays and their bundles only for owner sessions to reduce visitor payload.
- Additional on-page workflows that are not simple Placeholder replacement, once Dashboard scope grows.

## Platform and integration

- Local editing follow-ups (`@raurus/local`): export/import of Local content and Local assets, dev-time persistence into project files, multi-tab conflict/sync handling, server sync and asset-upload migration, and storage persistence requests (`navigator.storage.persist`) (see [ADR-0008](adr/0008-local-editing-without-server.md) and [research](research/local-editing-without-server.md)).
- Shared persistence and validation seams: extract the shared `PageStore` seam for HTTP and local adapters, share placeholder shape/URL validation rules with `@raurus/server`, and support custom `basePath`/i18n Page id normalization when needed.
- Admin route mounting helpers for frameworks where the configured admin prefix collides with file-system routing conventions.
- Static/ISR deployment guidance and helpers for session-aware launchers without leaking owner chrome into shared caches.
- Non-React server-backed page client and session-binding parity with `useRaurusPage`/`RaurusPageProvider` (core-ui already ships custom-element launcher, editable, and Drawer elements, and `@raurus/local` covers Local editing DOM wiring).
- Additional database/storage adapter coverage and automated schema migration helpers.
