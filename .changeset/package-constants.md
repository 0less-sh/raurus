---
"@raurus/core-ui": minor
"@raurus/react": minor
"@raurus/server": minor
"@raurus/tstart-react": minor
"@raurus/vinext": minor
---

Keep constants scoped to the folder or module that owns them, define string-literal sets as `as const` enum objects with derived union types and lists, and export user-facing constants from package entries. Use `*_ENUM` members directly instead of creating alias constants for individual enum values.

- `@raurus/core-ui` moves raurus constants into `src/raurus/constants.ts`, Drawer constants into `src/raurus/slots/constants.ts`, placeholder constants into `src/placeholders/constants.ts`, and icon constants into `src/raurus/icons.ts`. String-literal sets use `*_ENUM` objects, derive literal types from enum values, and build lists from enum values with `as const satisfies readonly ...[]`.
- `@raurus/react` moves editable text constants into `src/components/constants.ts` and path/debounce/page-load constants into `src/hooks/constants.ts`, using the same enum-object/type/list pattern. It re-exports `DEFAULT_DASHBOARD_URL` as a value, all user-facing core-ui constants, enum objects, lists, and literal types, plus its own constants; adapter re-exports expose them from `@raurus/tstart-react` and `@raurus/vinext`.
- `@raurus/server` moves auth/admin constants into `src/auth/constants.ts`, database constants into `src/database/constants.ts`, and storage/upload constants into `src/storage/constants.ts`; root-module constants remain in their owning modules (`src/server.ts`, `src/authorization.ts`, `src/placeholders.ts`, `src/router.ts`). String-literal sets use enum objects, derived literal types, and lists, and the public entry exports the user-facing defaults, limits, enum objects, lists, and types.
- `@raurus/vinext` and private `@raurus/vite-custom-plugins` remove package-global `src/constants.ts` files and keep constants local to the module that uses them.
