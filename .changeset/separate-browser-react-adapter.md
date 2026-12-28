---
"@raurus/browser-react": minor
"@raurus/react": minor
"@raurus/browser": patch
---

Move React Browser editing bindings out of `@raurus/react` into the new opt-in `@raurus/browser-react` package. `@raurus/browser-react` exports `useRaurusBrowser`, `RaurusBrowserProvider`, and their option/result types over `createBrowserRaurusController` from `@raurus/browser` and `RaurusProvider`/`usePathname` from `@raurus/react`. `@raurus/react` no longer depends on `@raurus/browser` and no longer exports Browser editing APIs, keeping the base React package free of IndexedDB/Browser editing dependencies and preventing `@raurus/vinext`/`@raurus/tstart-react` re-exports from exposing Browser editing automatically; server-backed `useRaurusPage`/`RaurusPageProvider` remain in `@raurus/react` and now preserve edits made while a Draft load is in flight instead of letting the older Draft response overwrite them. `@raurus/browser` remains framework-agnostic (React-free) and its React usage docs now point to `@raurus/browser-react`; `examples/react-no-server` imports Browser editing bindings from `@raurus/browser-react`. See ADR-0009.
