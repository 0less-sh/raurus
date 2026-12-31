# Vue

Framework integration for Raurus. Last updated: 2026-12-31.

## Packages

| Package | Description |
| --- | --- |
| `@raurus/vue` | Vue 3 components, composables, and server-backed page hooks over `@raurus/core` and `@raurus/client`, re-exporting Page path and Raurus UI theme helpers |
| `@raurus/browser-vue` | Optional Vue 3 Browser editing bindings over `@raurus/browser` and `@raurus/vue` |

i18n library adapters `@raurus/paraglide`, `@raurus/next-intl`, and `@raurus/i18next` produce the `RaurusPagePaths` policy consumed by Raurus hooks/providers; apps install/import the adapter for their library instead of depending on `@raurus/core` directly for Page paths.

## Examples

- [`examples/vue-no-server`](../../examples/vue-no-server) — Vite+ Vue 3 Browser editing with IndexedDB and no server; includes dynamic URL navigation (`/`, `/blog/hello-world`, `/blog/second-post`) with per-Page Browser content, displayed Page id, separate Site theme and Raurus UI theme switchers, and library-provided double-click/Escape Edit mode shortcuts.

## Capabilities

Status: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

| Capability | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Framework binding | Implemented | `@raurus/vue` | Vue 3 components/composables over `@raurus/core` |
| Browser editing | Implemented | `@raurus/browser-vue`; [`examples/vue-no-server`](../../examples/vue-no-server) | Separate opt-in adapter package per [ADR-0009](../adr/0009-separate-browser-framework-adapters.md) |
| Server-backed page client | Implemented | `@raurus/client` `createPageClient`/`createHttpPageStore`; `@raurus/vue` `useRaurusPage`, `RaurusPageProvider` | Uses the shared Page client for page loading, session refresh, debounced saves, Publish, image upload, SSR snapshots, and `pagePaths`/`locale` Page ids; no dedicated Vue server example or E2E app yet |
| Dynamic paths and i18n routing | Implemented | `@raurus/vue` `usePathname`; `@raurus/browser-vue` `useRaurusBrowser` `pagePaths`, `locale`; `@raurus/vue` `useRaurusPage` `pagePaths`, `locale`; `@raurus/core/page-paths` and adapters; [`examples/vue-no-server`](../../examples/vue-no-server) dynamic URL nav | Server-backed and Browser editing resolve basePath, locale Page id policies, and rewrites; dynamic URL nav demonstrates isolated IndexedDB Browser content per concrete pathname; Raurus interface copy is English-only |

## Meta-framework integrations

Nuxt support is planned with other non-React meta-framework integrations (see [Roadmap](../roadmap.md)); a Vue server-backed example is also planned.

## Related

- [Roadmap](../roadmap.md)
- [ADR-0001](../adr/0001-framework-agnostic-ui-sdk-web-components.md)
- [ADR-0002](../adr/0002-fetch-first-backend-server.md)
- [ADR-0005](../adr/0005-draft-published-page-snapshots.md)
- [ADR-0007](../adr/0007-client-side-dashboard-editing.md)
- [ADR-0008](../adr/0008-browser-editing-without-server.md)
- [ADR-0009](../adr/0009-separate-browser-framework-adapters.md)
- [ADR-0010](../adr/0010-dynamic-paths-and-i18n.md)
- [ADR-0011](../adr/0011-separate-raurus-ui-theme.md)
