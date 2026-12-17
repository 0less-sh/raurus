# @raurus/server

Fetch-first backend server for Raurus placeholder content and asset uploads. Shared workspace conventions in [AGENTS.md](../../AGENTS.md). Design: [ADR-0002](../../docs/adr/0002-fetch-first-backend-server.md).

## Stack

- oRPC 2 beta (`@orpc/server`, `@orpc/openapi`, `@orpc/arktype`) as the router/OpenAPI handler.
- ArkType 3 (`arktype`) schemas for request/response validation and OpenAPI JSON Schema generation.
- `@orpc/openapi/fetch` `OpenAPIHandler` for the Web `Request`/`Response` fetch adapter.
- `OpenAPIReferenceHandlerPlugin` + Scalar for the interactive docs UI and OpenAPI JSON document.

## Layout

- `src/index.ts` — public entry; exports `createRaurusServer`, placeholder types/cloning, `ContentRepository`/`ObjectStorage` seams, and `createMemoryRepository`/`createSqlRepository`.
- `src/server.ts` — assembles the oRPC `OpenAPIHandler`, body limit plugin, Scalar/OpenAPI reference plugin, ArkType→JSON Schema converter, and `fetch(Request): Promise<Response>`.
- `src/router.ts` — oRPC procedures with `openapi()` routing metadata, upload lifecycle logic, and `errorResponseBodyEncoder`.
- `src/schemas.ts` — ArkType schemas for params, bodies, outputs, and the error response JSON Schema.
- `src/placeholders.ts` — ArkType schemas for placeholder data matching `@raurus/core-ui`'s `Data` union, plus clone/parse helpers.
- `src/database/` — `ContentRepository` seam and adapters: `memory`, shared `sql` driver, `d1`, `turso`, `postgres`, `mongo`.
- `src/storage/` — `ObjectStorage` seam and the `s3mini` adapter with `r2Storage`/`s3Storage` presets.
- `src/**/*.test.ts` — handler tests using memory repository/fake storage, adapter tests, and s3mini tests with injected `fetch`.

## Behavior

- `createRaurusServer({ path, storage, database, upload?, maxBodyBytes?, docs? })` returns `{ fetch(request): Promise<Response> }`, safe to detach and mount in any framework catch-all route. `path` defaults to `/api/raurus` and also prefixes generated asset URLs.
- Routes: `GET {path}/pages/{pageId}`, `PUT`/`DELETE {path}/pages/{pageId}/placeholders/{placeholderId}`, `POST {path}/assets`, `POST {path}/assets/{assetId}/complete`, `GET`/`DELETE {path}/assets/{assetId}`.
- Docs: Scalar UI at `{path}/docs` and OpenAPI JSON at `{path}/spec.json` by default; configurable with `docs: { title?, path?, specPath? }`, disabled with `docs: false`.
- Request bodies are limited by `BodyLimitPlugin` (`maxBodyBytes`, default 1 MiB); upload declarations are checked against `upload.maxBytes`. Shape validation is ArkType via oRPC Standard Schema support; validation errors return 400 with `{ error: { code, message, issues? } }`.
- Errors map to HTTP statuses through oRPC `COMMON_ERROR_STATUSES`: `BAD_REQUEST` 400, `NOT_FOUND` 404, `CONFLICT` 409, `PAYLOAD_TOO_LARGE` 413, `UNSUPPORTED_MEDIA_TYPE` 415, `INTERNAL_SERVER_ERROR` 500; internal error messages are sanitized. Unmatched routes/methods return 404 with `{ error: { code: "NOT_FOUND", message } }` (oRPC does not emit a 405 Allow response).
- Upload flow: create pending asset + signed PUT URL, client uploads directly, `complete` verifies with `headObject`, rejects oversized objects, and resolves `url` from `storage.publicUrl` or the API proxy route.
- SQL adapters share one implementation and create `raurus_placeholders` / `raurus_assets` lazily on first use; Mongo uses `raurus_placeholders` / `raurus_assets` collections with a unique `(pageId, placeholderId)` index.
- `s3mini` expects a bucket-scoped endpoint; `r2Storage` uses region `auto`, `s3Storage` defaults to a virtual-hosted bucket endpoint. Presigned PUTs sign `Content-Type`.
- Only Web APIs are used in the core module (`Request`, `Response`, `ReadableStream`, `crypto.randomUUID`); adapters accept structurally-typed user clients so provider drivers are not bundled.
- Auth is not built in; deployments must wrap `server.fetch` with middleware. Placeholder writes are last-write-wins per placeholder.

## Standards

- Keep the core entry free of `s3mini` imports; storage adapters are subpath exports (`@raurus/server/storage/s3mini`) so unused adapters tree-shake out.
- Database adapters are subpath exports (`@raurus/server/database/{memory,d1,turso,postgres,mongo,sql}`). Keep provider clients structural; do not add driver dependencies.
- Schema validation lives in `src/schemas.ts` and `src/placeholders.ts` with ArkType. Use `openapi()` metadata on each procedure for method/path/structures/status.
- Procedures use `inputStructure: "detailed"` and `outputStructure: "detailed"`; output schemas describe `{ status, headers?, body? }` literals so OpenAPI response statuses are accurate.
- Error codes should be listed in the router error map; throw `ORPCError` with a code from `COMMON_ERROR_STATUSES` rather than ad-hoc HTTP handling.
- Keep the oRPC packages pinned to the beta line currently installed; upgrade them together (all `@orpc/*` packages must match).
- Use Changesets at the repo root for public changes.

## Testing

- `pnpm --filter @raurus/server test` runs node unit tests with an in-memory SQLite driver (`node:sqlite`), fake D1/Postgres/Mongo clients, injected `fetch` for s3mini, and handler tests covering routes, validation/issues, upload lifecycle, docs and spec.
- `pnpm --filter @raurus/server typecheck` checks types; root `pnpm check` covers formatting, lint, and types.
- Build with `pnpm --filter @raurus/server build` (`vp pack`); `vp pack` maintains `package.json` exports for subpaths.
