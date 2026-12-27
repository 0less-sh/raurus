# Plain HTML / Web Components

Baseline integration for Raurus Web Components without a framework. Last updated: 2026-12-28.

All integrations consume `@raurus/core-ui` Web Components as the framework-agnostic baseline.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/core-ui` | Framework-agnostic visual editing elements built with UI SDK Web Components |
| `@raurus/local` | Local editing Draft/Published page persistence and Local assets in IndexedDB |

## Examples

- [`examples/plain-html-no-server`](../../examples/plain-html-no-server) — vanilla TypeScript + HTML using `@raurus/core-ui` and `@raurus/local` with no server.

## Capabilities

Status: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

| Capability | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Local editing | Implemented | `@raurus/local` DOM wiring (`connectLocalRaurus`); [`examples/plain-html-no-server`](../../examples/plain-html-no-server) | Browser storage per origin; no Owner or Admin surface |
| Server-backed page client | Planned | — | Non-React server-backed page client and session-binding parity with `useRaurusPage`/`RaurusPageProvider` in [Shared foundations](../roadmap.md#1-shared-foundations) |

## Related

- [Roadmap](../roadmap.md)
- [ADR-0008](../adr/0008-local-editing-without-server.md)
- [ADR-0009](../adr/0009-separate-local-framework-adapters.md)
- [`@raurus/local` README](../../packages/local/README.md)
