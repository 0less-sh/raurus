# Plain HTML / Web Components

Baseline integration for Raurus Web Components without a framework. Last updated: 2026-12-29.

All integrations consume `@raurus/core-ui` Web Components as the framework-agnostic baseline.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/core-ui` | Framework-agnostic visual editing elements built with UI SDK Web Components |
| `@raurus/browser` | Browser editing Draft/Published page persistence and Browser assets in IndexedDB |

## Examples

- [`examples/plain-html-no-server`](../../examples/plain-html-no-server) — vanilla TypeScript + HTML using `@raurus/core-ui` and `@raurus/browser` with no server; includes dynamic URL navigation (`/`, `/blog/hello-world`, `/blog/second-post`) with per-Page Browser content and displayed Page path.

## Capabilities

Status: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

| Capability | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Browser editing | Implemented | `@raurus/browser` DOM wiring (`connectBrowserRaurus`); [`examples/plain-html-no-server`](../../examples/plain-html-no-server) | Browser storage per origin; no Owner or Admin surface; `pagePaths`/`locale`/`translator` supported |
| Dynamic paths and i18n copy | Implemented | `connectBrowserRaurus` `pagePaths`, `locale`, `translator`; `@raurus/shared`; [`examples/plain-html-no-server`](../../examples/plain-html-no-server) dynamic URL nav | Same Page path policy and locale-bound Raurus UI copy as server/React integrations; each concrete pathname (`/`, `/blog/hello-world`, `/blog/second-post`) keeps isolated IndexedDB Draft/Published content |
| Server-backed page client | Planned | — | Non-React server-backed page client and session-binding parity with `useRaurusPage`/`RaurusPageProvider` in [Shared foundations](../roadmap.md#1-shared-foundations) |

## Related

- [Roadmap](../roadmap.md)
- [ADR-0008](../adr/0008-browser-editing-without-server.md)
- [ADR-0009](../adr/0009-separate-browser-framework-adapters.md)
- [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md)
- [`@raurus/browser` README](../../packages/browser/README.md)
