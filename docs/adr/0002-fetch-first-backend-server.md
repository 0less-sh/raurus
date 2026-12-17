# Fetch-first backend server

Raurus needs a backend for editing content: placeholders stored per page and image uploads stored in object storage. The server ships as a fetch-API module that a framework mounts under a configurable path, and depends on two small seams: object storage and a content repository. Framework-specific route files and provider adapters are thin glue around one core module.

## Considered Options

- **Framework SDK per framework** — dropped; every target framework already hands a standard Web `Request` to a route handler and accepts a Web `Response`. A `fetch` handler plus one-line route files covers Astro, Next.js, Nuxt/Nitro, SvelteKit, TanStack Start, Cloudflare Workers, Bun, and Deno without framework dependencies or adapter packages.
- **Server-proxied uploads** — dropped; uploading image bytes through the API route hits Worker/server request body limits and spends compute on streaming. The API issues a pre-signed PUT URL, the browser uploads directly to object storage, and a completion call records the verified metadata. (A proxy is still used to *serve* private assets.)
- **Generic query-builder/ORM database seam** — dropped; Kysely/Drizzle cover SQL but not MongoDB, and still require dialect packages. A domain repository interface is smaller, maps to both SQL tables and Mongo collections, and keeps validation and URL logic in one module.
- **Generic key-value/document database seam** — dropped; listing placeholders by page and atomic per-placeholder upserts need either prefix queries or domain-specific query methods. Putting the domain operations in the seam keeps each adapter short and explicit.
- **Separate packages per storage/database provider** — deferred; adapters accept user-constructed provider clients through structural types, so they add no runtime dependencies. Subpath exports in `@raurus/server` keep them out of bundles that do not import them. Split a package out only if an adapter needs a heavy runtime dependency.

## Decision

`@raurus/server` exports a single HTTP module and two seams:

```
framework route file (one-line Request → Response forward)
  └─ RaurusServer.fetch(Request): Promise<Response>
       ├─ ContentRepository        placeholders + asset metadata
       └─ ObjectStorage            pre-signed uploads, object read/head/delete
```

The HTTP layer is built on oRPC 2 beta: an `OpenAPIHandler` from `@orpc/openapi/fetch` exposes procedures defined with `os` in `router.ts`, validates requests and responses with ArkType 3 schemas via Standard Schema, and backs `OpenAPIReferenceHandlerPlugin` so Scalar serves the docs UI and OpenAPI JSON document. oRPC owns routing, OpenAPI metadata, body parsing, and error serialization; procedures own upload state transitions, asset URL resolution, and domain errors. Adapters only translate storage and persistence calls. The handler is stateless per request and uses Web APIs only (`Request`, `Response`, `ReadableStream`, `crypto.randomUUID`), so it runs on Node 20+, Bun, Deno, and Workers without Node built-ins or compatibility flags.

### Server module

```ts
const server = createRaurusServer({
    // Full request pathname prefix, including any app base path. Default "/api/raurus".
    path: "/api/raurus",
    storage: s3miniStorage({ endpoint, region, accessKeyId, secretAccessKey }),
    database: d1Repository(env.DB),
    upload: {
        maxBytes: 10 * 1024 * 1024, // default 10 MiB
        allowedContentTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
        expiresIn: 300, // pre-signed PUT lifetime in seconds
    },
    maxBodyBytes: 1024 * 1024, // default 1 MiB, enforced by oRPC RequestLimitHandlerPlugin
    docs: { title: "Raurus API", path: "/docs", specPath: "/spec.json" }, // or false
});
```

oRPC's `OpenAPIReferenceHandlerPlugin` serves the Scalar API reference at `{path}/docs` (or `docs.path`) and the OpenAPI document at `{path}/spec.json` (or `docs.specPath`) by default, keeping at least one segment below the mount prefix so every framework catch-all route matches; set `docs: false` to disable both. The OpenAPI document is produced by `OpenAPIGenerator` with `ArkTypeToJsonSchemaConverter` and documents both success and error response schemas. oRPC packages are pinned on the 2.0 beta line and should be upgraded together.

`server.fetch` is an own arrow-function property, safe to pass detached to `Bun.serve`, `Deno.serve`, or a framework handler. The framework catch-all route must be mounted where the path matches `path`; the handler still checks the prefix and returns 404 for anything outside it. Asset URLs generated for private storage use the same `path` prefix.

### HTTP API

Placeholder payloads mirror `@raurus/core-ui`'s `Data` union (`text`, `image`, `link`) and are validated at the boundary. `pageId` and `placeholderId` are URL-encoded path segments; split the raw pathname before decoding so an encoded `/` stays inside one segment. Pages are namespaces, not stored entities: a page with no placeholders returns 200 with an empty array.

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

1. `POST /assets` validates `contentType` against the allowlist and `size` against `maxBytes`, generates `assetId = crypto.randomUUID()`, and sets the storage key to `assets/{assetId}.{ext-from-mime}` (never user-supplied path text). It creates a `pending` asset record, asks `ObjectStorage.createUploadUrl` for a URL signed with `contentType`, and returns `{ asset, upload: { method: "PUT", url, headers, expiresAt } }`.
2. The client PUTs the file directly to `upload.url` with `upload.headers` (the signed `Content-Type`). Bucket CORS must allow the site origin, `PUT`, and `Content-Type`.
3. `POST /assets/{assetId}/complete` verifies the object with `headObject`, rejects or removes an object larger than `maxBytes`, replaces the declared size with the verified size, sets `url`, and marks the record `ready`. The response's `asset.url` is what the editor stores in an image placeholder.
4. `url` resolution: if the storage adapter exposes a `publicUrl(key)` (CDN/custom domain configured), use that absolute URL for zero server traffic; otherwise return the stable root-relative API URL `{path}/assets/{assetId}`, which the GET route streams from storage.

Asset responses expose an `AssetView` (`id`, `url`, `status`, `contentType`, `size`, `filename`, `pageId`, `placeholderId`, `createdAt`, `updatedAt`); the object key stays server-internal. Errors are JSON `{ error: { code, message, issues? } }` with standard statuses mapped from oRPC codes: `BAD_REQUEST` 400 (malformed request, validation, mismatched placeholder id; validation errors include public Standard Schema `issues`), `NOT_FOUND` 404 (unknown route/method or asset), `CONFLICT` 409 (completion before upload), `PAYLOAD_TOO_LARGE` 413 (body or upload over limit), `UNSUPPORTED_MEDIA_TYPE` 415, `INTERNAL_SERVER_ERROR` 500 (sanitized; internal error details are not leaked). Unmatched paths or methods return 404 rather than a 405 with `Allow`, since oRPC's matcher does not distinguish them. Request validation is ArkType (via oRPC's Standard Schema support); body size is limited by oRPC's `RequestLimitHandlerPlugin` exposed as `BodyLimitPlugin`. SVG is excluded from the default allowlist because same-origin SVG navigation executes script; asset responses send `X-Content-Type-Options: nosniff`.

### Object storage seam

```ts
export interface ObjectStorage {
    createUploadUrl(input: {
        key: string;
        contentType: string;
        expiresIn: number;
    }): Promise<{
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
```

`s3miniStorage(config)` implements this seam with `s3mini` (`createUploadUrl` → `getPresignedUrl("PUT", key, expiresIn, {}, { "Content-Type": contentType })`; `headObject` → `objectExists`/`getContentLength`; `getObject` → `getObjectResponse`; `deleteObject`; optional `publicUrl` built from `publicBaseUrl`). s3mini takes a **bucket-scoped endpoint** and runs on Node, Bun, and Workers without polyfills. Since it speaks S3-compatible SigV4, S3 and R2 are presets over the same adapter, not duplicate adapters:

- `s3miniStorage({ endpoint, region, ... })` — MinIO, Backblaze B2, Spaces, Garage, Ceph, Scaleway, or a custom endpoint.
- `r2Storage({ accountId, bucket, accessKeyId, secretAccessKey, publicBaseUrl? })` — endpoint `https://{accountId}.r2.cloudflarestorage.com/{bucket}`, region `auto`.
- `s3Storage({ bucket, region, accessKeyId, secretAccessKey, publicBaseUrl? })` — virtual-hosted bucket endpoint, region explicit.

Future providers implement `ObjectStorage` directly; one adapter already proves the seam, and tests use an in-memory fake.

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
- `createMemoryRepository()` — in-memory maps for tests, demos, and local prototyping.

Adapters accept already-connected client objects typed structurally, so the package does not depend on or bundle `pg`, libsql, or MongoDB drivers and does not lock their versions. The driver packages remain the application's dependencies.

### Framework mounting

Every target framework exposes a standard `Request` and accepts a standard `Response` from a catch-all server route. Only the location and export names differ:

| Framework | Route file | Glue |
| --- | --- | --- |
| Astro | `src/pages/api/raurus/[...path].ts` | `export const prerender = false; export const ALL = ({ request }) => server.fetch(request);` |
| Next.js App Router | `app/api/raurus/[...path]/route.ts` | export `GET`, `POST`, `PUT`, `DELETE` functions taking `request` and returning `server.fetch(request)` |
| Nuxt / Nitro (h3 v1) | `server/api/raurus/[...path].ts` | `export default defineEventHandler((event) => server.fetch(toWebRequest(event)))` |
| Nitro v3 / h3 v2 | same route | `export default defineHandler((event) => server.fetch(event.req))` |
| SvelteKit | `src/routes/api/raurus/[...path]/+server.ts` | export `GET`, `POST`, `PUT`, `DELETE` handlers forwarding `request` |
| TanStack Start | `src/routes/api/raurus/$.ts` | `createFileRoute("/api/raurus/$")({ server: { handlers: { GET, POST, PUT, DELETE } } })` forwarding `request` |
| Fetch runtimes | module export / server entry | Cloudflare Workers `export default server`; Bun `Bun.serve({ fetch: (request) => server.fetch(request) })`; Deno `Deno.serve(server.fetch)` |

Both Astro rest params and SvelteKit rest params match zero or more trailing segments; Next.js `[...path]` and TanStack `$` need at least one segment after the mount point, which holds because every API route starts with `/pages/` or `/assets/`. Astro's `ALL` catches every method; the other frameworks require explicit method exports (their route handlers only dispatch exported methods). The route folder and `server.path` are configured independently by the app and must agree; `path` is the single source used for asset URLs.

### Testing seams

The handler is tested directly through its interface with `createMemoryRepository()` and an in-memory `ObjectStorage` fake: routing, base path, ArkType validation/issues, upload state transitions, size/content-type rejection, error mapping, Scalar/OpenAPI docs, and public-vs-proxy asset delivery all run without a framework or network. SQL adapters are tested against an in-memory SQLite database via `node:sqlite`; D1, Postgres, and Mongo clients use fakes in unit tests, and provider integration tests can be added behind env gating. The s3mini adapter accepts an injected `fetch` in its config, so pre-signing and object operations can be unit-tested without a bucket.

## Risks and non-goals

- **Authentication/authorization is not in the core handler.** These routes can mutate content, so deployments must wrap `server.fetch` with app middleware/hooks (every framework above has a server middleware seam). A future optional operation-aware authorizer can live behind the same seam.
- **Last-write-wins per placeholder.** No locking or ETag/If-Match conflict detection in v1; two editors changing the same placeholder concurrently overwrite each other. Different placeholders on a page do not conflict because each is its own row/document.
- **Pending assets are not garbage-collected.** An upload that is never completed leaves a pending metadata row and an unreferenced object; a cleanup job is future work.
- **Pre-signed PUTs do not enforce size client-side at storage.** `maxBytes` is checked at completion; an oversized object can temporarily exist until `complete` deletes it (or bucket-side policies are added).
- **Image transformation, page registry/listing, multi-tenant isolation, versioning/migrations beyond lazy table creation, and shared client/server schema generation** are out of scope. Placeholder wire types duplicate `@raurus/core-ui`'s discriminated union; extract a shared schema package if the contract grows.

## References

- s3mini: <https://code.nolog.cz/thinking.tools/s3mini>, usage/API: <https://github.com/good-lly/s3mini/blob/master/USAGE.md>, Cloudflare R2 guide (bucket-scoped endpoint, Workers without `nodejs_compat`): <https://developers.cloudflare.com/r2/examples/aws/s3mini/>
- Astro endpoints/`ALL` and rest params: <https://docs.astro.build/en/guides/endpoints/>, <https://docs.astro.build/en/guides/routing/>
- Next.js route handlers and catch-all segments: <https://nextjs.org/docs/app/api-reference/file-conventions/route>, <https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes>
- Nuxt server routes: <https://nuxt.com/docs/guide/directory-structure/server>, h3 `toWebRequest`/`sendWebResponse`: <https://github.com/unjs/h3/blob/v1.15.11/src/utils/request.ts>, h3 v2 `H3Event.req`: <https://h3.dev/guide/api/h3event>
- SvelteKit routing/rest params: <https://svelte.dev/docs/kit/routing>, <https://svelte.dev/docs/kit/advanced-routing>
- TanStack Start server routes: <https://tanstack.com/start/latest/docs/framework/react/guide/server-routes>
- Cloudflare D1 database API: <https://developers.cloudflare.com/d1/worker-api/d1-database/>
- oRPC OpenAPI handler and reference plugin: <https://orpc.dev/docs/openapi/openapi-handler>, <https://orpc.dev/docs/plugins/openapi-reference>
- ArkType integration with oRPC: <https://orpc.dev/docs/integrations/arktype>
- ArkType schema syntax: <https://arktype.io/docs/>
