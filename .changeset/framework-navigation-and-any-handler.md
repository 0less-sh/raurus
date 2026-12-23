---
"@raurus/vinext": minor
"@raurus/tanstack-start": minor
---

Use framework navigation APIs in the adapter providers: `RaurusVinextProvider` now keys page identity with `usePathname()` from `next/navigation` (supplied by Vinext/Next), and `RaurusStartProvider` keys it with `useLocation().pathname` from `@tanstack/react-router` (normalized with `normalizePathname`). TanStack Start examples now forward all Raurus admin/API methods through a single `ANY` handler instead of separate `GET`/`POST`/`PUT`/`DELETE` handlers.
