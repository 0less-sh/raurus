# Separate Browser editing framework adapters

> Status: implemented 2026-12-27. Amends [ADR-0008](0008-browser-editing-without-server.md)'s placement of React Browser editing bindings.

Browser editing framework bindings are opt-in adapters, not part of the base framework packages. `@raurus/core-ui` remains the framework-agnostic editing primitive/UI with no persistence; `@raurus/browser` remains framework-agnostic browser persistence/controller/DOM adapter with no React dependency; base framework packages such as `@raurus/react` (and future Vue/Svelte/Solid bindings) depend only on `@raurus/core-ui`. React Browser editing bindings (`useRaurusBrowser`, `RaurusBrowserProvider`, and their types) ship in `@raurus/browser-react`, which composes `@raurus/browser` with `@raurus/react`.

## Considered Options

- **Keep React Browser editing bindings in `@raurus/react`** — dropped. Every React consumer would install and build `@raurus/browser` even without Browser editing, releases and tests would couple, and meta-framework adapters re-exporting `@raurus/react` (`@raurus/vinext`, `@raurus/tstart-react`) would inherit Browser editing APIs. Repeating this per framework multiplies the coupling.
- **Move `@raurus/browser` into `@raurus/core-ui`** — dropped. Editing UI/state and browser persistence/asset lifecycle have different reasons to change. Core-ui is consumed by SSR and server helpers that should not carry IndexedDB/storage scope, and framework bindings would depend on a combined package for every use. `@raurus/browser` already stays framework-agnostic as a separate deep module.
- **Move React bindings to `@raurus/browser/react`** — viable fallback if package count becomes a problem. Kept rejected for now because `@raurus/browser` would become framework-aware, need React tooling in its build, and depend on `@raurus/react`; separate adapter packages keep each framework toolchain and peer-dependency set isolated.
- **Introduce a generic multi-framework session seam now** — deferred. Only one Browser editing framework adapter exists; revisit a shared controller-to-provider seam once a second real adapter (for example Vue or Svelte) exists.

## Decision

- Add `@raurus/browser-react` exporting `useRaurusBrowser`, `RaurusBrowserProvider`, `UseRaurusBrowserOptions`, `UseRaurusBrowserResult`, `BrowserRaurusProviderProps`, and `RaurusBrowserProviderProps`, backed by `createBrowserRaurusController` from `@raurus/browser` and Provider/`usePathname` APIs from `@raurus/react`.
- Remove `@raurus/browser` from `@raurus/react`'s dependencies, build externals, scripts/docs, and remove `useRaurusBrowser` / `RaurusBrowserProvider` / their types from its entry. `@raurus/react` keeps its React bindings over `@raurus/core-ui` and the server-backed `useRaurusPage` / `RaurusPageProvider` hooks.
- Keep `@raurus/browser` unchanged and React-free; `examples/react-no-server` imports Browser editing bindings from `@raurus/browser-react` and React components/Provider from `@raurus/react`.
- Future framework Browser editing adapters follow the same pattern (`@raurus/browser-<framework>` depending on `@raurus/browser` and that framework binding), or adopt a shared seam if one is justified later.

## Consequences

- `@raurus/react` no longer pulls Browser editing or IndexedDB code, and `@raurus/vinext` / `@raurus/tstart-react` no longer re-export Browser editing APIs automatically.
- React apps using Browser editing install both `@raurus/react` and `@raurus/browser-react` (which brings `@raurus/browser`); React apps not using Browser editing are unaffected.
- The published surface gains one small public package per framework Browser editing adapter; `@raurus/browser` stays free of React and framework dependencies.
