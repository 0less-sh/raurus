# Fetch-first backend server

> Update 2026-12-20: [ADR-0003](0003-raurus-admin-surface.md) adds the optional operation-aware `authorize` seam, default-deny mutations, Origin/Fetch Metadata guards, and docs gating to `createRaurusServer`, plus the admin composition in `createRaurus`. The core handler remains auth-free.
>
> Update 2026-12-23: the repository seam and HTTP API gained Draft/Published page methods and routes (`getPublishedPage`, `publishPage`, `GET {path}/pages/{pageId}/draft`, `POST {path}/pages/{pageId}/publish`), and SQL/Mongo storage gained published-page snapshots plus the bootstrap marker; see [ADR-0005](0005-draft-published-page-snapshots.md). The `ContentRepository` and HTTP API tables below describe the original v1 surface.
>
> Update 2026-12-26: the repository seam gained `listPages` for the session-protected client-side Dashboard endpoints in [ADR-0007](0007-client-side-dashboard-editing.md), and [ADR-0008](0008-browser-editing-without-server.md) adds Browser editing without a server. The seam design below still stands.
>
> Update 2026-12-31: oRPC was upgraded from the `2.0.0-beta.55` line to stable `2.0.1`; `@orpc/server` and `@orpc/openapi` remain pinned together.
>
- Schema validation uses Valibot. OpenAPI JSON Schema conversion uses Valibot's Standard JSON Schema implementation (`~standard.jsonSchema`) via `@valibot/to-json-schema`, with `ReadableStream` response bodies documented as `{ type: "string", format: "binary" }`.

Raurus needs a backend for editing content: placeholders stored per page and image uploads stored in object storage. The server ships as a fetch-API module that a framework mounts under a configurable path, and depends on two seams: object storage and a content repository. Framework-specific route files and provider adapters are thin glue around one core module. Local development ships as Node-only storage/repository adapters behind subpath exports rather than files duplicated in each example.

## Considered Options

- **Framework SDK per framework** — dropped; every target framework already hands a standard Web `Request` to a route handler and accepts a Web `Response`. A `fetch` handler plus one-line route files covers Astro, Next.js, Nuxt/Nitro, SvelteKit, TanStack Start, Cloudflare Workers, Bun, and Deno without framework dependencies or adapter packages.
- **Server-proxied uploads** — dropped; uploading image bytes through the API route hits Worker/server request body limits and spends compute on streaming. The API issues a pre-signed PUT URL, the browser uploads directly to object storage, and a completion call records the verified metadata. (A proxy is still used to *serve* private assets.)
- **Generic query-builder/ORM database seam** — dropped; Kysely/Drizzle cover SQL but not MongoDB, and still require dialect packages. A domain repository interface is smaller, maps to both SQL tables and Mongo collections, and keeps validation and URL logic in one module.
- **Generic key-value/document database seam** — dropped; listing placeholders by page and atomic per-placeholder upserts need either prefix queries or domain-specific query methods. Putting the domain operations in the seam keeps each adapter short and explicit.
- **Separate packages per storage/database provider** — deferred; adapters accept user-constructed provider clients through structural types, so they add no runtime dependencies. Subpath exports in `@raurus/server` keep them out of bundles that do not import them. Split a package out only if an adapter needs a heavy runtime dependency.
- **oRPC plugin or direct upload procedure for local uploads** — dropped; oRPC routing interceptors only match under the handler prefix and run behind `BodyLimitPlugin` (`maxBodyBytes`, default 1 MiB), while a direct upload procedure reverses the presigned-upload decision for every environment. Local upload fulfillment runs before `handler.handle` in `createRaurusServer.fetch` instead.
- **Duplicated local storage in each example** — dropped; both examples carried identical Node filesystem code and hand-written fetch wrappers that drifted from the server mount path. The adapters live in `@raurus/server/storage/local` and `@raurus/server/database/local` subpaths.

## Decision

`@raurus/server` exports a single HTTP module and two seams:

```
framework route file (one-line Request → Response forward)
  └─ RaurusServer.fetch(Request): Promise<Response>
       ├─ UploadHandlingStorage?    signed local upload PUT fulfillment (optional capability)
       ├─ ContentRepository         placeholders + asset metadata
       └─ ObjectStorage             pre-signed uploads, object read/head/delete
```

The HTTP layer is built on stable oRPC 2 (`2.0.1`): an `OpenAPIHandler` from `@orpc/openapi/fetch` exposes procedures defined with `os` in `router.ts`, validates requests and responses with Valibot schemas via Standard Schema, and backs `OpenAPIReferenceHandlerPlugin` so Scalar serves the docs UI and OpenAPI JSON document. oRPC owns routing, OpenAPI metadata, body parsing, and error serialization; procedures own upload state transitions, asset URL resolution, and domain errors. Adapters only translate storage and persistence calls. The core handler is stateless per request and uses Web APIs only (`Request`, `Response`, `ReadableStream`, `crypto.randomUUID`), so it runs on Node 20+, Bun, Deno, and Workers without Node built-ins or compatibility flags. Node built-ins live only in the Node-only local adapter subpaths.

### Server module

```ts
const server = createRaurusServer({
    // Full request pathname prefix, including any app base path. Default "/_raurus/api".
    path: "/_raurus/api",
    storage: s3miniStorage({ endpoint, region, accessKeyId, secretAccessKey }),
    database: d1Repository(env.DB),
    upload: {
        maxBytes: 10 * 1024 * 1024, // default 10 MiB
        allowedContentTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
        expiresIn: 300, // pre-signed PUT lifetime in seconds
        path: "/uploads", // relative to path; local direct-upload mount, default "/uploads"
    },
    maxBodyBytes: 1024 * 1024, // default 1 MiB, enforced by oRPC RequestLimitHandlerPlugin
    docs: { title: "Raurus API", path: "/docs", specPath: "/spec.json" }, // or false
});
```

`upload.path` resolves once against `path` (default `{path}/uploads`, e.g. `/_raurus/api/uploads`). The same resolved path is passed to `storage.createUploadUrl({ ..., uploadPath })` and to `handleUploadRequest`, and `upload.maxBytes` is the single size limit shared by local upload handling, declaration checks, and completion checks. Object storage ignores `uploadPath`.

oRPC's `OpenAPIReferenceHandlerPlugin` serves the Scalar API reference at `{path}/docs` (or `docs.path`) and the OpenAPI document at `{path}/spec.json` (or `docs.specPath`) by default, keeping at least one segment below the mount prefix so every framework catch-all route matches; set `docs: false` to disable both. The OpenAPI document is produced by `OpenAPIGenerator` with Valibot's Standard JSON Schema support (`~standard.jsonSchema`) and documents both success and error response schemas. oRPC packages are pinned together on the stable `2.0.1` line and should be upgraded together.

`server.fetch` is an own arrow-function property, safe to pass detached to `Bun.serve`, `Deno.serve`, or a framework handler. The framework catch-all route must be mounted where the path matches `path`; the handler still checks the prefix and returns 404 for anything outside it. Asset URLs generated for private storage use the same `path` prefix.

### HTTP API

Placeholder shapes and safe URL rules come from `@raurus/core/placeholders`; server request/response schemas remain Valibot-owned. `pageId` and `placeholderId` are URL-encoded path segments; split the raw pathname before decoding so an encoded `/` stays inside one segment. Pages are namespaces, not stored entities: a page with no placeholders returns 200 with an empty array.

| Method | Path | Body / Result |
| --- | --- | --- |
| GET | `{path}/pages/{pageId}` | `{ pageId, placeholders: PlaceholderData[] }` (200, empty when none) |
| PUT | `{path}/pages/{pageId}/placeholders/{placeholderId}` | `PlaceholderData` with matching `placeholder_id`; 200 saved data (last-write-wins upsert) |
| DELETE | `{path}/pages/{pageId}/placeholders/{placeholderId}` | 204, idempotent |
| POST | `{path}/assets` | `{ filename, contentType, size?, pageId?, placeholderId? }`; 201 `{ asset, upload }` |
| POST | `{path}/assets/{assetId}/complete` | 200 `{ asset }`; idempotent once `ready` |
| GET | `{path}/assets/{assetId}` | 200 streamed object (or 302 to public URL), immutable cache headers |
| DELETE | `{path}/assets/{assetId}` | 204; deletes storage object and metadata record |

Startup does not perform network I/O. The upload flow:

1. `POST /assets` validates `contentType` against the allowlist and `size` against `maxBytes`, generates `assetId = crypto.randomUUID()`, and sets the storage key to `assets/{assetId}.{ext-from-mime}` (never user-supplied path text). It creates a `pending` asset record, asks `ObjectStorage.createUploadUrl` for a URL signed with `contentType` (passing the resolved `uploadPath`), and returns `{ asset, upload: { method: "PUT", url, headers, expiresAt } }`.
2. The client PUTs the file directly to `upload.url` with `upload.headers` (the signed `Content-Type`). Bucket CORS must allow the site origin, `PUT`, and `Content-Type`. With `UploadHandlingStorage` (local filesystem), `createRaurusServer.fetch` calls `storage.handleUploadRequest(request, { uploadPath, maxBytes })` before `handler.handle`; a non-null `Response` is returned directly, so local uploads bypass the JSON body limit and need no per-example fetch wrapper.
3. `POST /assets/{assetId}/complete` verifies the object with `headObject`, rejects or removes an object larger than `maxBytes`, replaces the declared size with the verified size, sets `url`, and marks the record `ready`. The response's `asset.url` is what the editor stores in an image placeholder.
4. `url` resolution: if the storage adapter exposes a `publicUrl(key)` (CDN/custom domain configured), use that absolute URL for zero server traffic; otherwise return the stable root-relative API URL `{path}/assets/{assetId}`, which the GET route streams from storage.

Asset responses expose an `AssetView` (`id`, `url`, `status`, `contentType`, `size`, `filename`, `pageId`, `placeholderId`, `createdAt`, `updatedAt`); the object key stays server-internal. Errors are JSON `{ error: { code, message, issues? } }` with standard statuses mapped from oRPC codes: `BAD_REQUEST` 400 (malformed request, validation, mismatched placeholder id; validation errors include public Standard Schema `issues`), `NOT_FOUND` 404 (unknown route/method or asset), `CONFLICT` 409 (completion before upload), `PAYLOAD_TOO_LARGE` 413 (body or upload over limit), `UNSUPPORTED_MEDIA_TYPE` 415, `INTERNAL_SERVER_ERROR` 500 (sanitized; internal error details are not leaked). Unmatched paths or methods return 404 rather than a 405 with `Allow`, since oRPC's handler reports `matched: false` for both.

### Object storage seam

```ts
export interface CreateUploadUrlInput {
    key: string;
    contentType: string;
    expiresIn: number;
    uploadPath?: string; // local adapters use it; object storage ignores it
}

export interface ObjectStorage {
    createUploadUrl(input: CreateUploadUrlInput): Promise<{
        method: "PUT";
        url: string;
        headers: Record<string, string>;
        expiresAt: string;
    }>;
    headObject(key: string): Promise<{ size: number } | null>;
    getObject(key: string): Promise<{
        body: ReadableStream<Uint8Array>;
        contentType: string | null;
        contentLength: number | null;
        etag: string | null;
    } | null>;
    deleteObject(key: string): Promise<void>;
    /** Present when the adapter can serve objects directly (public bucket/CDN). */
    publicUrl?(key: string): string | null;
}

/** Optional capability: storage that fulfills direct upload PUTs itself. */
export interface UploadHandlingStorage extends ObjectStorage {
    handleUploadRequest(
        request: Request,
        options: { uploadPath: string; maxBytes: number }
    ): Promise<Response | null>;
}

export const isUploadHandlingStorage: (
    storage: ObjectStorage
) => storage is UploadHandlingStorage;
```

`s3miniStorage(config)` implements `ObjectStorage` with `s3mini` (`createUploadUrl` → `getPresignedUrl("PUT", key, expiresIn, {}, { "Content-Type": contentType })`; `headObject` → `objectExists`/`getContentLength`; `getObject` → `getObjectResponse`; `deleteObject`; optional `publicUrl` built from `publicBaseUrl`). s3mini takes a **bucket-scoped endpoint** and runs on Node, Bun, and Workers without polyfills. Since it speaks S3-compatible SigV4, S3 and R2 are presets over the same adapter, not duplicate adapters:

- `s3miniStorage({ endpoint, region, ... })` — MinIO, Backblaze B2, Spaces, Garage, Ceph, Scaleway, or a custom endpoint.
- `r2Storage({ accountId, bucket, accessKeyId, secretAccessKey, publicBaseUrl? })` — endpoint `https://{accountId}.r2.cloudflarestorage.com/{bucket}`, region `auto`.
- `s3Storage({ bucket, region, accessKeyId, secretAccessKey, publicBaseUrl? })` — virtual-hosted bucket endpoint, region explicit.

`@raurus/server/storage/local` (`createLocalStorage(options?)`, Node-only) implements `UploadHandlingStorage` for local development. Defaults: directory `.data/uploads` from `process.cwd()`, HMAC-signed relative PUT URLs under the server-resolved `uploadPath` (never configured separately), `signingSecret` or a random secret persisted in `<directory>/.signing-secret` so upload URLs survive dev-server reloads, path-traversal guard on object keys, `Content-Length` + actual byte-size enforcement against `options.maxBytes`, `headObject`/`getObject`/`deleteObject`. Unrelated requests return `null` and fall through to the API handler. Future providers implement `ObjectStorage` directly; tests use an in-memory fake.

### Content repository seam and database adapters

```ts
export interface ContentRepository {
    listPlaceholders(pageId: string): Promise<PlaceholderData[]>;
    savePlaceholder(pageId: string, data: PlaceholderData): Promise<void>;
    deletePlaceholder(pageId: string, placeholderId: string): Promise<void>;
    getAsset(id: string): Promise<AssetRecord | null>;
    saveAsset(asset: AssetRecord): Promise<void>;
    deleteAsset(id: string): Promise<void>;
}
```

`AssetRecord` adds `objectKey` to `AssetView` and `status: "pending" | "ready"`. The repository owns physical layout; adapters run `CREATE TABLE IF NOT EXISTS` / index creation lazily once on first use (memoized promise), not at server construction.

SQL adapters share one implementation over a tiny driver descriptor:

```ts
interface SqlDriver {
    dialect: "sqlite" | "postgres" | "mysql";
    all<T>(sql: string, params: unknown[]): Promise<T[]>;
    run(sql: string, params: unknown[]): Promise<void>;
}
```

The shared implementation owns two tables — `raurus_placeholders (page_id, placeholder_id TEXT, data TEXT, updated_at TEXT, PRIMARY KEY (page_id, placeholder_id))` and `raurus_assets (id PRIMARY KEY, object_key, status, content_type, size INTEGER, filename, page_id, placeholder_id, url, created_at, updated_at)` — and dials placeholder syntax (`?` vs `$n`), DDL types, and upsert clause (`ON CONFLICT` vs `ON DUPLICATE KEY`). Timestamps are ISO-8601 UTC text. Built-ins:

- `d1Repository(binding)` — wraps a Cloudflare D1 binding (`prepare().bind().all()/run()`), SQLite dialect.
- `tursoRepository(client)` — wraps a `@libsql/client`-shaped `execute` client, SQLite dialect (local or remote libSQL).
- `postgresRepository(pool)` — wraps a `pg`/Neon-shaped `query(sql, params)` client, Postgres dialect.
- `createSqlRepository(driver)` — shared SQL implementation and escape hatch for any driver with `{ dialect, all, run }`.
- `mongoRepository(db)` — `raurus_placeholders` collection keyed by `(pageId, placeholderId)` with a unique compound index, `raurus_assets` keyed by `_id`; upserts via `updateOne({ ..., }, { $set }, { upsert: true })`.
- `createMemoryRepository()` — in-memory maps for tests and ephemeral demos.
- `createLocalRepository(options?)` — `@raurus/server/database/local`, Node-only `node:sqlite` (`DatabaseSync`, requires Node >= 22.5) wrapped as a `SqlDriver` over the shared SQL implementation; default `.data/raurus.sqlite` from `process.cwd()`, `":memory:"` supported, `close()` for cleanup, WAL journaling for file databases. Persists placeholders and asset metadata across dev-server restarts/reloads and composes with the existing schema/upsert logic; it is a subpath because `node:sqlite` is Node-only (Workers resolves it to a non-functional stub) and still experimental/release-candidate upstream.

Adapters accept already-connected client objects typed structurally, so the package does not depend on or bundle `pg`, libsql, or MongoDB drivers and does not lock their versions. The driver packages remain the application's dependencies.

### Local development wiring

```ts
import { createRaurusServer } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";

const server = createRaurusServer({
    storage: createLocalStorage(),
    database: createLocalRepository(),
});
export const fetch = server.fetch;
```

Defaults keep local dev zero-config: uploads in `.data/uploads`, metadata in `.data/raurus.sqlite`, signing secret from `signingSecret` or the storage directory, uploads handled by `server.fetch` at `/_raurus/api/uploads` without a separate wrapper. Applications supply overrides through their own env validation (the examples map `RAURUS_STORAGE_DIR`, `RAURUS_DATABASE_PATH`, and `RAURUS_SIGNING_SECRET`); packages read no environment variables. Delete `.data` to reset local state; incomplete pending assets persist there until removed.

### Framework mounting

Every target framework exposes a standard `Request` and accepts a standard `Response` from a catch-all server route. Only the location and export names differ:

| Framework | Route file | Glue |
| --- | --- | --- |
| Astro | `src/pages/_raurus/api/[...path].ts` | `export const prerender = false; export const ALL = ({ request }) => server.fetch(request);` |
| Next.js App Router | `app/%5Fraurus/api/[[...path]]/route.ts` | export `GET`, `POST`, `PUT`, `DELETE` functions taking `request` and returning `server.fetch(request)` |
| Nuxt / Nitro (h3 v1) | `server/routes/_raurus/api/[...path].ts` | `export default defineEventHandler((event) => server.fetch(toWebRequest(event)))` |
| Nitro v3 / h3 v2 | same route | `export default defineHandler((event) => server.fetch(event.req))` |
| SvelteKit | `src/routes/_raurus/api/[...path]/+server.ts` | export `GET`, `POST`, `PUT`, `DELETE` handlers forwarding `request` |
| TanStack Start | `src/routes/[_]raurus/api/$.ts` | `createFileRoute("/_raurus/api/$")({ server: { handlers: { ANY: ({ request }) => server.fetch(request) } } })` |
| Fetch runtimes | module export / server entry | Cloudflare Workers `export default server`; Bun `Bun.serve({ fetch: (request) => server.fetch(request) })`; Deno `Deno.serve(server.fetch)` |

Astro rest params, SvelteKit rest params, and Next.js optional catch-all `[[...path]]` match zero or more trailing segments; TanStack `$` needs at least one segment after the mount point, which holds because every API route starts with `/pages/`, `/assets/`, or the default `/uploads/` local upload path. Framework file-system rules may require escaping or a server catch-all for the leading `_` segment (Next/vinext uses `%5F`, TanStack uses `[_]`); the served URL remains `/_raurus/api`. Astro's `ALL` and TanStack Start's `ANY` catch every method; Next.js and SvelteKit require explicit method exports (their route handlers only dispatch exported methods). The route folder and `server.path` are configured independently by the app and must agree; `path` is the single source used for asset URLs and local upload URLs.

### Testing seams

The handler is tested directly through its interface with `createMemoryRepository()` and an in-memory `ObjectStorage` fake: routing, base path, Valibot validation issues, upload state transitions, size/content-type rejection, error mapping, Scalar/OpenAPI docs, upload-handling capability wiring, and public-vs-proxy asset delivery all run without a framework or network. SQL adapters are tested against an in-memory SQLite database via `node:sqlite`; local storage/repository tests use temporary directories and `DatabaseSync(":memory:")`; D1, Postgres, and Mongo clients use fakes in unit tests, and provider integration tests can be added behind env gating. The s3mini adapter accepts an injected `fetch` in its config, so pre-signing and object operations can be unit-tested without a bucket.

## Risks and non-goals

- **Authentication/authorization is not in the core handler.** These routes can mutate content, so deployments must wrap `server.fetch` with app middleware/hooks (every framework above has a server middleware seam). The operation-aware authorizer is provided at composition time by `createRaurusAuth`/`createRaurusAuthorize` (see [ADR-0003](0003-raurus-admin-surface.md)); the low-level handler can still be called with a custom `authorize` or `allowAnonymousWrites`.
- **Last-write-wins per placeholder.** No locking or ETag/If-Match conflict detection in v1; two editors changing the same placeholder concurrently overwrite each other. Different placeholders on a page do not conflict because each is its own row/document.
- **Pending assets are not garbage-collected.** An upload that is never completed leaves a pending metadata row and an unreferenced object; a cleanup job is future work. Local development persists these under `.data` until it is deleted.
- **Pre-signed PUTs do not enforce size client-side at storage.** `maxBytes` is checked at completion; an oversized object can temporarily exist until `complete` deletes it (or bucket-side policies are added). Local upload handling checks `Content-Length` and the received byte count before writing.
- **Node-only local adapters.** `@raurus/server/storage/local` and `@raurus/server/database/local` use Node built-ins and `node:sqlite` (requires Node >= 22.5; the repo runtime is Node >= 24 per its docs); they are subpath exports and must not be imported in Workers or browser bundles. The core handler and other adapters stay Web-API-only.
- **Image transformation, page registry/listing, multi-tenant isolation, versioning/migrations beyond lazy table creation, and shared client/server schema generation** are out of scope. Placeholder shapes and URL rules are shared through `@raurus/core/placeholders`; server request/response schemas remain Valibot-owned.

## References

- s3mini: <https://code.nolog.cz/thinking.tools/s3mini>, usage/API: <https://github.com/good-lly/s3mini/blob/master/USAGE.md>, Cloudflare R2 guide (bucket-scoped endpoint, Workers without `nodejs_compat`): <https://developers.cloudflare.com/r2/examples/aws/s3mini/>
- Node.js SQLite (`node:sqlite`, Release candidate, added v22.5.0): <https://nodejs.org/api/sqlite.html>
- Node.js `crypto.timingSafeEqual`: <https://nodejs.org/api/crypto.html#cryptotimingsafeequalequala>
- Cloudflare Workers Node.js compatibility (`node:sqlite` stub): <https://developers.cloudflare.com/workers/runtime-apis/nodejs/>
- Astro endpoints/`ALL` and rest params: <https://docs.astro.build/en/guides/endpoints/>, <https://docs.astro.build/en/guides/routing/>
- Next.js route handlers and catch-all segments: <https://nextjs.org/docs/app/api-reference/file-conventions/route>, <https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes>
- Nuxt server routes: <https://nuxt.com/docs/guide/directory-structure/server>, h3 `toWebRequest`/`sendWebResponse`: <https://github.com/unjs/h3/blob/v1.15.11/src/utils/request.ts>, h3 v2 `H3Event.req`: <https://h3.dev/guide/api/h3event>
- SvelteKit routing/rest params: <https://svelte.dev/docs/kit/routing>, <https://svelte.dev/docs/kit/advanced-routing>
- TanStack Start server routes: <https://tanstack.com/start/latest/docs/framework/react/guide/server-routes>
- Cloudflare D1 database API: <https://developers.cloudflare.com/d1/worker-api/d1-database/>
- oRPC OpenAPI handler and reference plugin: <https://orpc.dev/docs/openapi/openapi-handler>, <https://orpc.dev/docs/plugins/openapi-reference>
- Valibot integration with oRPC: <https://orpc.dev/docs/integrations/valibot>
- Valibot schema syntax: <https://valibot.io/docs/>
