# TanStack Start (React)

Meta-framework integration for Raurus using React on TanStack Start. Base framework: [React](react.md). Last updated: 2026-12-30.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/tstart-react` | Server Page snapshot loader, provider wiring with TanStack Router navigation blockers, and `@raurus/react` client API re-exports |
| `@raurus/paraglide` | Paraglide JS adapter for Raurus Page path policies using the generated `deLocalizeUrl`/`localizeUrl` helpers |

## Examples

- [`examples/tstart`](../../examples/tstart) — TanStack Start + React 19 on Vite+ with local SQLite content storage, local file storage, Paraglide JS (`en`/`de`) localization via `@raurus/paraglide`, and a dynamic `/blog/$slug` route.
- [`examples/tstart-cf`](../../examples/tstart-cf) — TanStack Start on Cloudflare Workers with D1 and R2; mounts the admin surface through `[_]raurus` routes and adds Paraglide JS (`en`/`de`) localization via `@raurus/paraglide` and a dynamic `/blog/$slug` route behind a custom `src/server.ts` middleware worker entrypoint.

Both examples host their own **Site theme** switcher (`.dark`/`app-theme`) separately from the Raurus UI theme (`data-raurus-theme`/`raurus.theme`) in the Drawer and Dashboard; `tstart` E2E also covers double-click Edit mode entry and Escape exit while keeping the owner session.

## Capabilities

Status: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

| Capability | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Server Page snapshot loader | Implemented | `@raurus/tstart-react/server` (`loadRaurusStartSnapshot`, `RaurusStartSnapshotError`), `RaurusStartProvider` | Root-route/server-function snapshot loading forwards session `Set-Cookie`; provider remounts by resolved Page id and flushes drafts before client navigation with `useBlocker` |
| Admin route mounting | Implemented | [`examples/tstart`](../../examples/tstart), [`examples/tstart-cf`](../../examples/tstart-cf) `[_]raurus` routes | Routes `/_raurus` and nested admin/API paths; shared mounting helpers remain roadmap work |
| Dynamic paths and i18n routing | Implemented | `@raurus/tstart-react/server` and `RaurusStartProvider` `pagePaths`/`locale`; `@raurus/paraglide` (`createParaglideRaurusPagePaths`); [`examples/tstart`](../../examples/tstart) and [`examples/tstart-cf`](../../examples/tstart-cf) Paraglide JS integration | Server loader resolves public request pathname and locale; client uses browser-facing `location.publicHref` instead of internal rewritten pathname; examples use locale-qualified Page ids (`/en/...`, `/de/...`) with Paraglide localized public paths (`/de/funktionen`, `/de/neuigkeiten/:slug`), localized app content/navigation, and separate English/German drafts for `/blog/hello-world` and `/de/neuigkeiten/hello-world`; `@raurus/paraglide` derives the path policy from the generated runtime helpers so apps do not declare/import `@raurus/core` directly; Raurus interface copy and Admin/API paths stay English-only and unlocalized |

React framework binding, Browser editing via `@raurus/browser-react`, and the server-backed page client are inherited from [React](react.md); there is no dedicated TanStack Start Browser editing example yet.

TanStack Start (Solid) is a separate future integration covered by the meta-framework research item in the roadmap; it does not have an integration file yet.

## Known follow-ups

- Shared admin route mounting helpers remain tracked in [Shared foundations](../roadmap.md#1-shared-foundations).
- Add a dedicated Browser editing example or guidance for this meta-framework if needed.

## Related

- [Roadmap](../roadmap.md)
- [ADR-0002](../adr/0002-fetch-first-backend-server.md)
- [ADR-0005](../adr/0005-draft-published-page-snapshots.md)
- [Server-side data fetch research](../research/server-side-data-fetch.md)
- [Dynamic paths and i18n research](../research/dynamic-paths-and-i18n.md)
- [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md)
- [ADR-0011](../adr/0011-separate-raurus-ui-theme.md)
- [`@raurus/tstart-react` README](../../packages/tstart-react/README.md)
