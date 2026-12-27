# Separate Local editing framework adapters

> Status: implemented 2026-12-27. Amends [ADR-0008](0008-local-editing-without-server.md)'s placement of React Local editing bindings.

Local editing framework bindings are opt-in adapters, not part of the base framework packages. `@raurus/core-ui` remains the framework-agnostic editing primitive/UI with no persistence; `@raurus/local` remains framework-agnostic browser persistence/controller/DOM adapter with no React dependency; base framework packages such as `@raurus/react` (and future Vue/Svelte/Solid bindings) depend only on `@raurus/core-ui`. React Local editing bindings (`useRaurusLocal`, `RaurusLocalProvider`, and their types) ship in `@raurus/local-react`, which composes `@raurus/local` with `@raurus/react`.

## Considered Options

- **Keep React Local editing bindings in `@raurus/react`** — dropped. Every React consumer would install and build `@raurus/local` even without Local editing, releases and tests would couple, and meta-framework adapters re-exporting `@raurus/react` (`@raurus/vinext`, `@raurus/tstart-react`) would inherit Local editing APIs. Repeating this per framework multiplies the coupling.
- **Move `@raurus/local` into `@raurus/core-ui`** — dropped. Editing UI/state and browser persistence/asset lifecycle have different reasons to change. Core-ui is consumed by SSR and server helpers that should not carry IndexedDB/storage scope, and framework bindings would depend on a combined package for every use. `@raurus/local` already stays framework-agnostic as a separate deep module.
- **Move React bindings to `@raurus/local/react`** — viable fallback if package count becomes a problem. Kept rejected for now because `@raurus/local` would become framework-aware, need React tooling in its build, and depend on `@raurus/react`; separate adapter packages keep each framework toolchain and peer-dependency set isolated.
- **Introduce a generic multi-framework session seam now** — deferred. Only one Local editing framework adapter exists; revisit a shared controller-to-provider seam once a second real adapter (for example Vue or Svelte) exists.

## Decision

- Add `@raurus/local-react` exporting `useRaurusLocal`, `RaurusLocalProvider`, `UseRaurusLocalOptions`, `UseRaurusLocalResult`, `LocalRaurusProviderProps`, and `RaurusLocalProviderProps`, backed by `createLocalRaurusController` from `@raurus/local` and Provider/`usePathname` APIs from `@raurus/react`.
- Remove `@raurus/local` from `@raurus/react`'s dependencies, build externals, scripts/docs, and remove `useRaurusLocal` / `RaurusLocalProvider` / their types from its entry. `@raurus/react` keeps its React bindings over `@raurus/core-ui` and the server-backed `useRaurusPage` / `RaurusPageProvider` hooks.
- Keep `@raurus/local` unchanged and React-free; `examples/react-no-server` imports Local editing bindings from `@raurus/local-react` and React components/Provider from `@raurus/react`.
- Future framework Local editing adapters follow the same pattern (`@raurus/local-<framework>` depending on `@raurus/local` and that framework binding), or adopt a shared seam if one is justified later.

## Consequences

- `@raurus/react` no longer pulls Local editing or IndexedDB code, and `@raurus/vinext` / `@raurus/tstart-react` no longer re-export Local editing APIs automatically.
- React apps using Local editing install both `@raurus/react` and `@raurus/local-react` (which brings `@raurus/local`); React apps not using Local editing are unaffected.
- The published surface gains one small public package per framework Local editing adapter; `@raurus/local` stays free of React and framework dependencies.
