# Support Matrix

Framework and meta-framework implementation tracking. Update this file when integration work lands; roadmap tasks and research items remain in [`docs/roadmap.md`](roadmap.md). Last updated: 2026-12-28.

To add a capability, add its code to [Capabilities](#capabilities) first, then update the affected framework and meta-framework sections. To add a framework or meta-framework, add a section following the same pattern; meta-frameworks inherit their base framework's capabilities and track only meta-framework additions. Keep package names and examples in the Evidence column.

Status legend: **Implemented** means a shipped package or example exists; **Planned** means an implementation roadmap task covers it; **Research** means a roadmap research item covers it; **Partial** means only part of the capability is available.

## Capabilities

All targets can consume `@raurus/core-ui` Web Components as the framework-agnostic baseline, so `core-ui` is not tracked per target.

| Code | Applies to | Meaning |
| --- | --- | --- |
| `binding` | Framework | Framework components and hooks over `@raurus/core-ui` |
| `local-editing` | Framework, baseline | Local editing adapter or DOM wiring over `@raurus/local` |
| `server-client` | Framework, baseline | Server-backed page client and session-binding parity with `useRaurusPage`/`RaurusPageProvider` |
| `snapshot-loader` | Meta-framework | Server Page snapshot loader and provider wiring |
| `admin-routing` | Meta-framework | Admin surface mounted through framework route conventions; shared mounting helpers remain roadmap work |

## Baseline

### Plain HTML / Web Components

| Capability | Status | Evidence |
| --- | --- | --- |
| `local-editing` | Implemented | `@raurus/local` DOM wiring; `examples/plain-html-no-server` |
| `server-client` | Planned | Non-React server-backed client parity in [Shared foundations](roadmap.md#1-shared-foundations) |

## Frameworks

### React

| Capability | Status | Evidence |
| --- | --- | --- |
| `binding` | Implemented | `@raurus/react` |
| `local-editing` | Implemented | `@raurus/local-react`; `examples/react-no-server` |
| `server-client` | Implemented | `useRaurusPage`, `RaurusPageProvider`; exercised through the Vinext and TanStack Start examples |

### Vue

| Capability | Status | Evidence |
| --- | --- | --- |
| `binding` | Research | — |
| `local-editing` | Research | — |
| `server-client` | Research | — |

Meta-framework: [Nuxt](#nuxt).

### Svelte

| Capability | Status | Evidence |
| --- | --- | --- |
| `binding` | Research | — |
| `local-editing` | Research | — |
| `server-client` | Research | — |

Meta-framework: [SvelteKit](#sveltekit).

### Solid

| Capability | Status | Evidence |
| --- | --- | --- |
| `binding` | Research | — |
| `local-editing` | Research | — |
| `server-client` | Research | — |

Meta-frameworks: [SolidStart](#solidstart), [TanStack Start (Solid)](#tanstack-start-solid).

## Meta-frameworks

Meta-frameworks inherit their base framework's capabilities and list only meta-framework-specific capabilities below.

### Vinext / Next App Router

Base: [React](#react). React meta-frameworks inherit `@raurus/local-react` Local editing support, but no dedicated meta-framework Local editing example exists yet.

| Capability | Status | Evidence |
| --- | --- | --- |
| `snapshot-loader` | Implemented | `@raurus/vinext` |
| `admin-routing` | Implemented | `examples/vinext` (`%5Fraurus` route); shared mounting helpers remain roadmap work |

### TanStack Start (React)

Base: [React](#react). React meta-frameworks inherit `@raurus/local-react` Local editing support, but no dedicated meta-framework Local editing example exists yet.

| Capability | Status | Evidence |
| --- | --- | --- |
| `snapshot-loader` | Implemented | `@raurus/tstart-react` |
| `admin-routing` | Implemented | `examples/tstart`, `examples/tstart-cf` (`[_]raurus` routes); shared mounting helpers remain roadmap work |

### TanStack Start (Solid)

Base: [Solid](#solid).

| Capability | Status | Evidence |
| --- | --- | --- |
| `snapshot-loader` | Research | — |
| `admin-routing` | Research | — |

### Nuxt

Base: [Vue](#vue).

| Capability | Status | Evidence |
| --- | --- | --- |
| `snapshot-loader` | Research | — |
| `admin-routing` | Research | — |

### SvelteKit

Base: [Svelte](#svelte).

| Capability | Status | Evidence |
| --- | --- | --- |
| `snapshot-loader` | Research | — |
| `admin-routing` | Research | — |

### SolidStart

Base: [Solid](#solid).

| Capability | Status | Evidence |
| --- | --- | --- |
| `snapshot-loader` | Research | — |
| `admin-routing` | Research | — |

### Astro

Base: Multiple / Web Components.

| Capability | Status | Evidence |
| --- | --- | --- |
| `snapshot-loader` | Research | — |
| `admin-routing` | Research | — |
