# React

Framework integration for Raurus. Last updated: 2026-12-29.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/react` | React 19 components and server-backed page hooks over `@raurus/core-ui` |
| `@raurus/browser-react` | Optional React 19 Browser editing bindings over `@raurus/browser` and `@raurus/react` |

## Examples

- [`examples/react-no-server`](../../examples/react-no-server) — Vite+ React 19 Browser editing with IndexedDB and no server; includes dynamic URL navigation (`/`, `/blog/hello-world`, `/blog/second-post`) with per-Page Browser content and displayed Page id.
- Server-backed React usage is exercised through the [Vinext / Next App Router](vinext.md) and [TanStack Start (React)](tanstack-start-react.md) examples.

## Capabilities

Status: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

| Capability | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Framework binding | Implemented | `@raurus/react` | React 19 components and hooks over `@raurus/core-ui` |
| Browser editing | Implemented | `@raurus/browser-react`; [`examples/react-no-server`](../../examples/react-no-server) | Separate opt-in adapter package per [ADR-0009](../adr/0009-separate-browser-framework-adapters.md) |
| Server-backed page client | Implemented | `useRaurusPage`, `RaurusPageProvider` | Exercised through the Vinext and TanStack Start examples |
| Dynamic paths and i18n copy | Implemented | `useRaurusPage`/`RaurusPageProvider` `pagePaths`, `locale`, `translator`; `@raurus/shared`; [`examples/react-no-server`](../../examples/react-no-server) dynamic URL nav | Resolves basePath, locale Page id policies, rewrites, and locale-bound Raurus UI copy; snapshots carry optional `locale`; dynamic URL nav demonstrates isolated IndexedDB Browser content per concrete pathname |

## Meta-framework integrations

- [Vinext / Next App Router](vinext.md)
- [TanStack Start (React)](tanstack-start-react.md)

## Related

- [Roadmap](../roadmap.md)
- [ADR-0001](../adr/0001-framework-agnostic-ui-sdk-web-components.md)
- [ADR-0002](../adr/0002-fetch-first-backend-server.md)
- [ADR-0005](../adr/0005-draft-published-page-snapshots.md)
- [ADR-0007](../adr/0007-client-side-dashboard-editing.md)
- [ADR-0008](../adr/0008-browser-editing-without-server.md)
- [ADR-0009](../adr/0009-separate-browser-framework-adapters.md)
- [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md)
