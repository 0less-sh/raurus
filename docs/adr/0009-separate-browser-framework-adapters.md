# Separate Browser editing framework adapters

> Status: implemented 2026-12-27. Amends [ADR-0008](0008-browser-editing-without-server.md)'s placement of React Browser editing bindings. Amended 2026-12-31: `@raurus/browser-vue` adds the Vue binding, and the originally deferred shared seam now exists as the core framework runtime contracts plus `@raurus/client` `PageStore`/`createPageClient`; future framework bindings thin-wrap those shared contracts.

Browser editing framework bindings are opt-in adapters, not part of the base framework packages. `@raurus/core` remains the framework-agnostic editing primitive/UI with no persistence; `@raurus/browser` remains framework-agnostic browser persistence/controller/DOM adapter with no framework dependency; base framework packages `@raurus/react` and `@raurus/vue` (plus future Svelte/Solid bindings) compose `@raurus/core` with shared contracts from `@raurus/client`. Browser editing bindings (`useRaurusBrowser`, `RaurusBrowserProvider`, and their types) ship in `@raurus/browser-react` and `@raurus/browser-vue`, each composing `@raurus/browser` with its framework binding.

## Considered Options

- **Keep React Browser editing bindings in `@raurus/react`** — dropped. Every React consumer would install and build `@raurus/browser` even without Browser editing, releases and tests would couple, and meta-framework adapters re-exporting `@raurus/react` (`@raurus/vinext`, `@raurus/tstart-react`) would inherit Browser editing APIs. Repeating this per framework multiplies the coupling.
- **Move `@raurus/browser` into `@raurus/core`** — dropped. Editing UI/state and browser persistence/asset lifecycle have different reasons to change. Core is consumed by SSR and server helpers that should not carry IndexedDB/storage scope, and framework bindings would depend on a combined package for every use. `@raurus/browser` already stays framework-agnostic as a separate deep module.
- **Move React bindings to `@raurus/browser/react`** — viable fallback if package count becomes a problem. Kept rejected for now because `@raurus/browser` would become framework-aware, need React tooling in its build, and depend on `@raurus/react`; separate adapter packages keep each framework toolchain and peer-dependency set isolated.
- **Introduce a generic multi-framework session seam now** — originally deferred until a second real adapter existed; adopted 2026-12-31. The second adapter (Vue) now exists, and shared framework-neutral contracts, Placeholder validation, the `PageStore` seam, and the Page client live in `@raurus/core` and `@raurus/client`; Browser editing reactive bindings remain per-framework adapters over `createBrowserRaurusController`.

## Decision

- Add `@raurus/browser-react` exporting `useRaurusBrowser`, `RaurusBrowserProvider`, `UseRaurusBrowserOptions`, `UseRaurusBrowserResult`, `BrowserRaurusProviderProps`, and `RaurusBrowserProviderProps`, backed by `createBrowserRaurusController` from `@raurus/browser` and Provider/`usePathname` APIs from `@raurus/react`.
- Add `@raurus/browser-vue` exporting the same binding APIs for Vue 3 over `@raurus/browser` and `@raurus/vue` (reactive refs for state/props).
- Remove `@raurus/browser` from `@raurus/react`'s dependencies, build externals, scripts/docs, and remove `useRaurusBrowser` / `RaurusBrowserProvider` / their types from its entry. `@raurus/react` keeps its React bindings over `@raurus/core` and the server-backed `useRaurusPage` / `RaurusPageProvider` hooks.
- Keep `@raurus/browser` unchanged and framework-free; `examples/react-no-server` imports Browser editing bindings from `@raurus/browser-react` and React components/Provider from `@raurus/react`; `examples/vue-no-server` does the same for Vue with `@raurus/browser-vue` and `@raurus/vue`.
- Future framework Browser editing adapters (Svelte, Solid) follow the same pattern (`@raurus/browser-<framework>` depending on `@raurus/browser` and that framework binding), consuming the shared core contracts and Page seams without forking state machines.

## Consequences

- `@raurus/react` and `@raurus/vue` no longer pull Browser editing or IndexedDB code, and `@raurus/vinext` / `@raurus/tstart-react` do not re-export Browser editing APIs automatically.
- React apps using Browser editing install both `@raurus/react` and `@raurus/browser-react`; Vue apps install `@raurus/vue` and `@raurus/browser-vue` (both bring `@raurus/browser`); apps not using Browser editing are unaffected.
- The published surface gains one small public package per framework Browser editing adapter (`@raurus/browser-react`, `@raurus/browser-vue`, future Svelte/Solid equivalents); `@raurus/browser` stays free of framework dependencies.
