# @raurus/client

Framework-neutral page persistence seam and HTTP adapter for server-backed Raurus page content. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Layout

- `src/index.ts` — public entry; exports `PageStore` types, `createHttpPageStore`, `PageAuthorizationError`, HTTP adapter types/options, shared page-client default paths/debounce, and `PAGE_LOAD_SOURCE_ENUM`/`PAGE_LOAD_SOURCES`/`PageLoadSource`.
- `src/page-store.ts` — page-bound `PageStore` contract (`loadPublished`, `loadDraft`, `savePlaceholder`, `publish`, `uploadImage`, `checkSession`, optional `clear`) and result/image-context types. `PageStorePublished` carries `hasUnpublishedDraft?` as an optional owner-side hint.
- `src/http-page-store.ts` — `createHttpPageStore({ pageId, apiPath?, adminPath?, fetcher? })` implementing the Raurus server content and three-step asset-upload protocol over an injectable fetch. Parses every response before updating state, maps 401/403 to `PageAuthorizationError`, validates stored Placeholder shapes and safe URL schemes through `@raurus/core/placeholders`, and never imports framework packages.
- `src/constants.ts` — `DEFAULT_API_PATH`, `DEFAULT_ADMIN_PATH`, `DEFAULT_DEBOUNCE_MS`, and Page load source enum/list/type shared by server-backed page clients.
- `src/type-guards.ts` — JSON value/object contracts and named type predicates used by HTTP response parsing.
- `src/http-page-store.test.ts` — Node unit tests for published/draft loading, placeholder saves, publish parsing, upload lifecycle, authorization/session checks, malformed responses, custom paths, and unsafe stored payloads.

## Behavior and Standards

- `@raurus/client` is the shared `PageStore` seam consumed by `@raurus/browser` (`createBrowserPageStore`) and the planned framework-neutral Page client. Keep it fetch/persistence-agnostic where possible; HTTP-specific logic belongs in `createHttpPageStore`, and framework UI belongs in `@raurus/react`, `@raurus/vue`, and later framework packages.
- Depend on `@raurus/core/placeholders` for placeholder parsing, validation, and equality; keep that core subpath external in the pack (`neverBundle`) so apps dedupe one core package.
- `PageStore` methods are bound to one canonical Page id supplied to the adapter, so framework page clients can construct one per resolved Page and reuse it across load/draft/publish/upload flows.
- `checkSession` returns `boolean | null`: `null` means the adapter has no session endpoint or the check was inconclusive; callers must not revoke Edit capability on `null`.
- Validate remote JSON and stored Placeholder payloads before mutating visible state or issuing follow-up requests; malformed 200 responses become explicit errors, and 401/403 responses become `PageAuthorizationError` with actionable session-expired messages.
- Keep default API/admin paths, debounce timing, and Page load sources exported here for framework page clients; do not duplicate them per framework binding.

## Testing

- `pnpm --filter @raurus/client test` builds `@raurus/core` and runs Node unit tests.
- `pnpm --filter @raurus/client typecheck` builds `@raurus/core` and runs `tsc --noEmit`.
- `pnpm --filter @raurus/client build` runs `vp pack`.
