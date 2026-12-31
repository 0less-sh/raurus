# Plain HTML / Web Components

Baseline integration for Raurus Web Components without a framework. Last updated: 2026-12-31.

All integrations consume `@raurus/core` Web Components as the framework-agnostic baseline. Apps that use Paraglide JS, next-intl, or i18next can install the corresponding `@raurus/*` adapter for Page paths without declaring `@raurus/core` directly for path contracts.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/core` | Core Raurus package: framework-agnostic visual editing elements built with UI SDK Web Components plus shared framework runtime contracts, Placeholder validation (`@raurus/core/placeholders`), Page path contracts (`@raurus/core/page-paths`), browser pathname store (`@raurus/core/pathname`), and theme helpers (`@raurus/core/theme`) |
| `@raurus/browser` | Browser editing Draft/Published page persistence and Browser assets in IndexedDB |

## Examples

- [`examples/plain-html-no-server`](../../examples/plain-html-no-server) — vanilla TypeScript + HTML using `@raurus/core` and `@raurus/browser` with no server; includes dynamic URL navigation (`/`, `/blog/hello-world`, `/blog/second-post`) with per-Page Browser content, displayed Page path, separate Site theme and Raurus UI theme switchers, and library-provided double-click/Escape Edit mode shortcuts.

## Capabilities

Status: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

| Capability | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Browser editing | Implemented | `@raurus/browser` DOM wiring (`connectBrowserRaurus`); [`examples/plain-html-no-server`](../../examples/plain-html-no-server) | Browser storage per origin; no Owner or Admin surface; `pagePaths`/`locale` supported for Page identity |
| Dynamic paths and i18n routing | Implemented | `connectBrowserRaurus` `pagePaths`, `locale`; `@raurus/core/page-paths` and `@raurus/paraglide`/`@raurus/next-intl`/`@raurus/i18next` adapters; [`examples/plain-html-no-server`](../../examples/plain-html-no-server) dynamic URL nav | Same Page path policy as server/React/Vue integrations; each concrete pathname (`/`, `/blog/hello-world`, `/blog/second-post`) keeps isolated IndexedDB Draft/Published content; apps using Paraglide JS, next-intl, or i18next install the adapter package without declaring `@raurus/core` directly for Page paths; Raurus interface copy is English-only |
| Server-backed page client | Partial | `@raurus/client` (`PageStore`, `createBrowserPageStore`, `createHttpPageStore`, `createPageClient`) | Framework-neutral client seam is available for custom DOM wiring; a dedicated `<raurus-provider>` server binding is still roadmap work |

## Related

- [Roadmap](../roadmap.md)
- [ADR-0008](../adr/0008-browser-editing-without-server.md)
- [ADR-0009](../adr/0009-separate-browser-framework-adapters.md)
- [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md)
- [ADR-0011](../adr/0011-separate-raurus-ui-theme.md)
- [`@raurus/browser` README](../../packages/browser/README.md)
