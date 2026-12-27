---
"@raurus/local-react": minor
"@raurus/react": minor
"@raurus/local": patch
---

Move React Local editing bindings out of `@raurus/react` into the new opt-in `@raurus/local-react` package. `@raurus/local-react` exports `useRaurusLocal`, `RaurusLocalProvider`, and their option/result types over `createLocalRaurusController` from `@raurus/local` and `RaurusProvider`/`usePathname` from `@raurus/react`. `@raurus/react` no longer depends on `@raurus/local` and no longer exports Local editing APIs, keeping the base React package free of IndexedDB/Local editing dependencies and preventing `@raurus/vinext`/`@raurus/tstart-react` re-exports from exposing Local editing automatically; server-backed `useRaurusPage`/`RaurusPageProvider` remain in `@raurus/react` and now preserve edits made while a Draft load is in flight instead of letting the older Draft response overwrite them. `@raurus/local` remains framework-agnostic (React-free) and its React usage docs now point to `@raurus/local-react`; `examples/react-no-server` imports Local editing bindings from `@raurus/local-react`. See ADR-0009.
