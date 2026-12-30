# Vinext / Next App Router

Meta-framework integration for Raurus on Vinext / Next App Router. Base framework: [React](react.md). Last updated: 2026-12-30.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/vinext` | Server Page snapshot loader, pathname middleware helper, provider wiring, and `@raurus/react` client API re-exports |
| `@raurus/next-intl` | next-intl routing adapter for Raurus Page path policies (locale prefixes, custom prefixes, localized `pathnames`) |

## Examples

- [`examples/vinext`](../../examples/vinext) — Vinext App Router on Vite+ deployed on Cloudflare Workers with D1 and R2; mounts the admin surface through a `%5Fraurus` route and adds next-intl (`en`/`de`) `app/[locale]` routing via `@raurus/next-intl` and a dynamic `/blog/[slug]` route.

The example hosts its own **Site theme** switcher (`.dark`/`app-theme`) separately from the Raurus UI theme (`data-raurus-theme`/`raurus.theme`) in the Drawer and Dashboard.

## Capabilities

Status: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

| Capability | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Server Page snapshot loader | Implemented | `@raurus/vinext/server` (`loadRaurusVinextSnapshot`, `loadRaurusVinextSnapshotResult`, `createRaurusPathnameRequestHeaders`), `RaurusVinextProvider` | Root-layout snapshot loading is dynamic (`no-store`) because it carries `canEdit`; route handlers/actions can forward `Set-Cookie`; client navigation flushes drafts best-effort |
| Admin route mounting | Implemented | [`examples/vinext`](../../examples/vinext) `%5Fraurus` route | Routes `/_raurus` and nested admin/API paths; shared mounting helpers remain roadmap work |
| Dynamic paths and i18n routing | Implemented | `@raurus/vinext/server` and `RaurusVinextProvider` `pagePaths`/`locale`; `@raurus/next-intl` (`createNextIntlRaurusPagePaths({ routing })`); [`examples/vinext`](../../examples/vinext) next-intl integration | Proxy composes `createRaurusPathnameRequestHeaders` with next-intl middleware to keep the original public pathname; loaders/providers resolve locale-qualified Page ids (`/en/...`, `/de/...`) with locale-prefixed public paths (`/de/features`, `/de/blog/hello-world`), localized app content/navigation, separate English/German drafts for `/blog/hello-world` and `/de/blog/hello-world`, and `localeCookie: false` with explicit `pagePaths` locale-switch links; `@raurus/next-intl` derives the path policy from the app's `defineRouting` config (prefixes/custom prefixes/localized `pathnames`) so the app does not declare/import `@raurus/core` directly; Raurus interface copy and Admin/API paths stay English-only and unlocalized |

React framework binding, Browser editing via `@raurus/browser-react`, and the server-backed page client are inherited from [React](react.md); there is no dedicated Vinext Browser editing example yet.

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
- [`@raurus/vinext` README](../../packages/vinext/README.md)
