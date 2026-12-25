---
"@raurus/core-ui": minor
"@raurus/react": minor
"@raurus/server": minor
"@raurus/tstart-react": minor
"@raurus/vinext": minor
---

Centralize package-scoped constants in each package's `src/constants.ts`, export user-facing constants from package entries, and derive literal union types from `as const` constant lists.

- `@raurus/core-ui` moves default dashboard URL, Drawer sizing/storage keys, save/change reason lists, format tags, placeholder types, and icon paths into `src/constants.ts`; literal types such as `SaveStatus`, change reasons, placeholder types, Drawer modes/sides, and icon names derive from those constants.
- `@raurus/react` moves default API/admin paths, debounce interval, editable text tags, and page-load state constants into `src/constants.ts`; `RaurusEditableTextTag` derives from `EDITABLE_TEXT_TAGS`. It now re-exports `DEFAULT_DASHBOARD_URL` as a value (previously only re-exported as a type), all user-facing core-ui constants and literal types, and its own path/debounce/tag constants; adapter re-exports expose them from `@raurus/tstart-react` and `@raurus/vinext`.
- `@raurus/server` moves default paths/upload/auth/session/security constants, storage content types, SQL/Mongo identifiers, router errors, placeholder URL rules, and `as const` operation/status/dialect/placeholder type lists into `src/constants.ts`; literal types derive from those constants and the public entry exports the user-facing defaults, limits, operation/status/dialect lists, and placeholder type constants.
- `@raurus/vinext` moves `RAURUS_PATHNAME_HEADER` and server fallback constants into `src/constants.ts`; `@raurus/vite-custom-plugins` centralizes its plugin names, query suffixes, virtual prefixes, and vinext module identifiers.
