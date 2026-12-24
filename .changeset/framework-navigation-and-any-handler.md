---
"@raurus/vinext": minor
"@raurus/tstart-react": minor
---

Use framework navigation APIs in the adapter providers: `RaurusVinextProvider` now keys page identity with `usePathname()` from `next/navigation` (supplied by Vinext/Next), and `RaurusStartProvider` keys it with `useLocation().pathname` from `@tanstack/react-router` (normalized with `normalizePathname`). TanStack Start examples now forward all Raurus admin/API methods through a single `ANY` handler instead of separate `GET`/`POST`/`PUT`/`DELETE` handlers, and both examples mount one catch-all route per framework (`app/%5Fraurus/[[...path]]/route.ts` for Vinext and `[_]raurus/route.ts` + `[_]raurus/$.ts` for TanStack Start) that delegates to `raurus.fetch(request)` for both the admin and content API prefixes.
