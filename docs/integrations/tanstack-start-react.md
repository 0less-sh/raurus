# TanStack Start (React)

Meta-framework integration for Raurus using React on TanStack Start. Base framework: [React](react.md). Last updated: 2026-12-28.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/tstart-react` | Server Page snapshot loader, provider wiring with TanStack Router navigation blockers, and `@raurus/react` client API re-exports |

## Examples

- [`examples/tstart`](../../examples/tstart) — TanStack Start + React 19 on Vite+ with local SQLite content storage and local file storage.
- [`examples/tstart-cf`](../../examples/tstart-cf) — TanStack Start on Cloudflare Workers with D1 and R2; mounts the admin surface through `[_]raurus` routes.

## Capabilities

Status: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

| Capability | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Server Page snapshot loader | Implemented | `@raurus/tstart-react/server` (`loadRaurusStartSnapshot`, `RaurusStartSnapshotError`), `RaurusStartProvider` | Root-route/server-function snapshot loading forwards session `Set-Cookie`; provider remounts by pathname and flushes drafts before client navigation with `useBlocker` |
| Admin route mounting | Implemented | [`examples/tstart`](../../examples/tstart), [`examples/tstart-cf`](../../examples/tstart-cf) `[_]raurus` routes | Routes `/_raurus` and nested admin/API paths; shared mounting helpers remain roadmap work |

React framework binding, Browser editing via `@raurus/browser-react`, and the server-backed page client are inherited from [React](react.md); there is no dedicated TanStack Start Browser editing example yet.

TanStack Start (Solid) is a separate future integration covered by the meta-framework research item in the roadmap; it does not have an integration file yet.

## Known follow-ups

- Shared admin route mounting helpers and custom `basePath`/rewrites/i18n Page id handling are tracked in [Shared foundations](../roadmap.md#1-shared-foundations).
- Add a dedicated Browser editing example or guidance for this meta-framework if needed.

## Related

- [Roadmap](../roadmap.md)
- [ADR-0002](../adr/0002-fetch-first-backend-server.md)
- [ADR-0005](../adr/0005-draft-published-page-snapshots.md)
- [Server-side data fetch research](../research/server-side-data-fetch.md)
- [`@raurus/tstart-react` README](../../packages/tstart-react/README.md)
