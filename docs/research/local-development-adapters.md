# Research: local-development adapters for `@raurus/server`

> **Status (2026-12-17): implemented.** Core `UploadHandlingStorage` capability, `upload.path` resolution, `@raurus/server/storage/local` (`createLocalStorage`), and `@raurus/server/database/local` (`createLocalRepository`) are in place and the server-backed examples use them. The `examples/tanstack-start` example referenced below is now `examples/tstart` (Node) and `examples/tstart-cf` (Cloudflare). This note remains the research record; see ADR-0002 and `packages/server/AGENTS.md` for the shipped behavior.

Research date: 2026-12-17. Question: how can `@raurus/server` widen its `ObjectStorage` / `ContentRepository` seams and server wiring so local development is zero-config and friendly — shipping reusable adapters instead of duplicated per-example files — and should it ship a local filesystem storage (`createLocalStorage`-style) and a local persistent repository (`createMemoryRepository`-style)?

Evidence is from the repository at this commit (`packages/server/src/server.ts`, `router.ts`, `storage/types.ts`, `database/types.ts`, `database/sql.ts`, both examples, CI config) and from installed dependencies in `node_modules/.pnpm/@orpc+*@2.0.0-beta.55` and `@standard-server/*@0.16.0`, plus primary Node.js docs.

## Current state

- `ObjectStorage` (`packages/server/src/storage/types.ts`) has `createUploadUrl`, `headObject`, `getObject`, `deleteObject`, optional `publicUrl`. It has no request-fulfillment hook.
- `examples/vinext/lib/local-storage.ts` and `examples/tanstack-start/src/lib/local-storage.ts` are byte-identical copies (verified with `diff`): a Node filesystem `ObjectStorage` plus a non-seam method `handleUploadRequest(request): Promise<Response | null>`. Each example's `lib/raurus-server.ts` manually calls `storage.handleUploadRequest(request)` before `server.fetch(request)`, and uses `createMemoryRepository()`.
- `createRaurusServer` (`packages/server/src/server.ts`) builds an `OpenAPIHandler` with `BodyLimitPlugin({ maxBodySize: maxBodyBytes })` (default 1 MiB) and `OpenAPIReferenceHandlerPlugin`; `fetch` calls `handler.handle(request, { prefix: basePath })` and maps unmatched requests to 404 (`server.ts:170-212`).
- `createMemoryRepository` (`packages/server/src/database/memory.ts`) is process-local maps; content is lost on restart and on dev-server module reload/HMR.
- The SQL repository (`packages/server/src/database/sql.ts`) already supports `dialect: "sqlite"` over a tiny `SqlDriver { dialect, all, run }` and lazily creates `raurus_placeholders` / `raurus_assets`. Existing sqlite tests already drive it with `node:sqlite` `DatabaseSync(":memory:")` (`sql.test.ts:1-30`).
- CI (`.github/workflows/ci.yml`, `release.yml`) runs Node 24. Root `@types/node` is `^26.0.0`, package `@types/node` is `^26.6.12`; local Node is 26.13.1. The package has no `engines` field and the ADR currently claims Node 20+ for the core handler (`docs/adr/0002-fetch-first-backend-server.md`).

## 1. Local upload request handling

The signed local PUT URL must be fulfilled by app/server code because the browser uploads directly to it (ADR rejected server-proxied uploads for prod limits/compute). Today that means every framework example writes its own pre-check wrapper.

### Option comparison

| Option | How it works | Pros | Cons |
| --- | --- | --- | --- |
| **A. Optional method on `ObjectStorage`** (`handleUploadRequest?`) | `server.fetch` checks the method before/after `handler.handle`. | Minimal type change; existing adapter shape; framework routes stay thin. | Pollutes a remote-storage interface with HTTP concerns; optional method is a capability hidden in the main type. |
| **B. Separate capability interface** (recommended) | `UploadHandlingStorage extends ObjectStorage { handleUploadRequest(request, opts): Promise<Response \| null> }`; `createRaurusServer` type-guards and invokes it. | Clean seam: S3/D1 users never see it; `createLocalStorage` implements it; server owns wiring and mount path. | Still an extra seam type to document; needs an authoritative `uploadPath` and `maxBytes`. |
| **C. oRPC `StandardHandlerPlugin` / `routingInterceptor`** | Plugin's `init` adds a routing interceptor that returns `{ matched: true, response: StandardResponse }` for signed PUT paths. | No pre-check in app — `server.fetch` handles everything through one call; pattern matches `OpenAPIReferenceHandlerPlugin`. | Interceptors see `StandardLazyRequest`, not raw `Request`; upload path must be **under `prefix`**; hook runs after `BodyLimitPlugin`'s 1 MiB wrapper (see below); errors thrown in routing interceptors bypass procedure error encoding and bubble to the catch-all 500; couples local adapter behavior to oRPC beta internals. |
| **D. Direct binary upload procedure** | Add a procedure that receives the bytes (`octet-stream`) and writes storage. | Single protocol, trivial local handling. | Reverses the ADR decision (server-proxied uploads hit runtime body limits and spend compute); changes the API contract and client flow for every environment; uploads no longer exercise the presigned flow locally. |

### Exact oRPC beta behavior (installed source)

- `OpenAPIHandler` (`@orpc/openapi/dist/adapters/fetch/openapi-handler.js`) constructs `StandardHandler`; `FetchHandler.handle` converts the Web `Request` via `toStandardLazyRequest` (`@orpc/server/dist/adapters/fetch/handler.js`). `StandardLazyRequest` exposes `{ url, method, headers, signal, resolveBody(hint) }`; `resolveBody("octet-stream")` returns the raw `ReadableStream` (`@standard-server/fetch/dist/body.js`), not the original `Request`. Example implementation: `@standard-server+core@0.16.0/.../types.d.ts:41-51`.
- `StandardHandler.handle` (`@orpc/server/dist/adapters/standard/handler.js:20-31`) first rejects requests outside `prefix` (`matchesHttpPathPrefix(request.url, prefix)`), then runs `intercept(this.routingInterceptors, ...)` **before** `codec.resolveProcedure`. Therefore a plugin can only intercept paths under the handler `prefix`; it cannot own an arbitrary mount outside `basePath`.
- `RequestLimitHandlerPlugin` (exported as `BodyLimitPlugin` from `@orpc/server/fetch`, `dist/plugins/request-limit.js:24-61`) prepends a routing interceptor that replaces `request.resolveBody` with a version that checks `content-length > maxBodySize` and wraps the stream in a counting `TransformStream`. `CompositeStandardHandlerPlugin` (`dist/adapters/standard/plugin.js`) `init`s plugins in order (`sortPlugins` in `@orpc/shared/dist/plugin.js`), so plugins appended after `BodyLimitPlugin` run behind its wrapped `resolveBody`. If a local upload interceptor calls `resolveBody`, it would be capped at `maxBodyBytes` (default 1 MiB) even though uploads allow `upload.maxBytes` (default 10 MiB). A routing-interceptor upload would need to read the body without going through the wrapped `resolveBody` (impossible from `StandardLazyRequest` alone) or disable/override the body-limit plugin for uploads — fragile for a beta dependency.
- `OpenAPIReferenceHandlerPlugin` (`@orpc/openapi/dist/plugins/openapi-reference.js:36-55`) shows the interceptor pattern: `next()`, then if `!result.matched && method === "GET"`, match docs/spec via `matchesHttpPath` and return `{ matched: true, response }`. It returns responses directly rather than throwing, because routing-interceptor errors are outside the procedure's `try` error encoding (`handler.js:55-125` wraps procedure invocation, not routing interceptors). A local storage adapter shouldn't need to know this shape.
- `BodyLimitPlugin` only wraps bodies that procedures resolve; routing-interceptor uploads bypass it only if they avoid `resolveBody`, which the plugin ordering blocks. This is a strong argument for keeping local upload fulfillment **before `handler.handle`** in `createRaurusServer.fetch`, where the raw `Request` and full stream are available.

### `createUploadUrl` mount path, URLs, and body limits

- Today the example adapter hardcodes `uploadPath` default `/api/raurus/uploads` (`local-storage.ts:101-103`) while `createRaurusServer` separately has `path` (default `/api/raurus`). If an app changes `path`, the adapter URL and the framework catch-all route drift — exactly the configuration duplication the seam should remove.
- Recommended single source of truth: `createRaurusServer` resolves an upload path from `basePath` (e.g. `upload.path` option, default `${basePath}/uploads`, preserving `UploadOptions` extensibility). Pass it to the storage: `CreateUploadUrlInput` gains an optional `uploadPath?: string` (providers like S3 ignore it); the capability handler receives the same path (`handleUploadRequest(request, { uploadPath, maxBytes })`). Adapter-level `uploadPath` override can be dropped in favor of the server value, or kept only as a local-adapter test knob.
- Relative URLs (`/api/raurus/uploads/{key}?expires=...&signature=...`) are right for local dev: `createUploadUrl` has no request/origin context in `router.ts`'s `createAsset` handler, local dev frontend and API share an origin, and asset URLs already use root-relative API paths (`router.ts:90-92`, `292`). Absolute URLs are unnecessary (and would require threading request origin through the procedure context). Put the upload path under the server `path` prefix so the existing catch-all route (`app/api/raurus/[...path]/route.ts`, `src/routes/api/raurus/$.ts`) matches it; if the capability is called before `handler.handle`, the server can fulfill it regardless, but keeping it under `basePath` preserves catch-all routing in every framework and avoids extra route config.
- Body-size enforcement: `upload.maxBytes` is the authoritative upload limit. The server must pass it to `handleUploadRequest` (or the adapter must independently configure and document the same value) so it cannot drift from `upload.maxBytes`, and `completeAsset` already re-checks `head.size > upload.maxBytes` and deletes (`router.ts:268-276`). The pre-handler capability can check `Content-Length` early and count bytes while streaming; it is not subject to `maxBodyBytes` (JSON limit, 1 MiB) because it never enters the oRPC procedure pipeline. If a framework buffers the request before handing it to the route, the check still protects disk writes but not in-memory buffering; a stream-to-temp-file write avoids holding the whole image in memory.

**Recommendation for §1:** Option B — export `UploadHandlingStorage` (or `RequestHandlingStorage`) extending `ObjectStorage` with `handleUploadRequest(request: Request, options: { uploadPath: string; maxBytes: number }): Promise<Response | null>`. In `createRaurusServer.fetch`, before `handler.handle`, if storage has that method, call it and return non-null responses. Keep the oRPC plugin path rejected for now (beta coupling, 1 MiB body-limit interaction, prefix constraint); a plugin can be revisited only if framework routing without a catch-all becomes a requirement.

## 2. Local persistence

### `node:sqlite` facts and viability

- Node docs: `node:sqlite` was added in **v22.5.0**; unflagged from behind `--experimental-sqlite` in **v22.13.0 / v23.4.0**, still experimental; **v25.7.0** made it a **release candidate** (Stability 1.2). Current docs are Node 26.15.0 and local Node 26.13.1 (`https://nodejs.org/api/sqlite.html#sqlite`).
- CI runs Node **24** (`.github/workflows/ci.yml`), where `node:sqlite` is available without a flag but is still marked experimental (pre-25.7 release candidate). Root/package `@types/node` are 26.x, so types are present; package tests already import `DatabaseSync` (`sql.test.ts:1`). `node --experimental-sqlite` is not needed on Node 24+ (since 22.13/23.4), and no build flag was required in CI on Node 24.
- A local persistent repository maps cleanly onto `createSqlRepository` (`packages/server/src/database/sql.ts`): implement a `SqlDriver` with `dialect: "sqlite"`, `all: async (sql, params) => db.prepare(sql).all(...params)`, `run: async (sql, params) => { db.prepare(sql).run(...params); }` around `new DatabaseSync(path)` — the same shape already used in `sql.test.ts`. `createSqlRepository` owns DDL, `?` placeholders, `ON CONFLICT` upserts, and lazy schema initialization. File-backed SQLite adds `PRAGMA journal_mode = WAL` (optional) for dev-server readers/writers.
- **Node-only and experimental risks:** `node:sqlite` is not available in Node < 22.5, and is still experimental/release-candidate depending on Node version. Because the package currently advertises Node 20+ (ADR) and is `platform: "neutral"` (`packages/server/vite.config.ts`), this adapter must be a **subpath only** so core and browser/Workers bundles never import it. The adapter's docs should state **Node 22.5+** (practical target Node 24+ matching CI) and that the API is experimental.
- **Workers:** Cloudflare Workers does not natively support `node:sqlite`; since compatibility date `2026-01-29` and with `nodejs_compat` it provides a **non-functional stub** module (`https://developers.cloudflare.com/workers/runtime-apis/nodejs/#non-functional-stub-modules`, enabled by default with `nodejs_compat` after that date). Importing `@raurus/server/database/local` in a Worker would load the stub and fail when constructed. Subpath isolation keeps the normal `@raurus/server` core Workers-compatible; README/AGENTS should mark `database/local` and `storage/local` as Node-only.
- **Bundling / `vp pack`:** `pack` uses tsdown with `platform: "neutral"` (`vite.config.ts`; `https://viteplus.dev/guide/pack`). Node-builtin imports in a separate entry (`./src/database/local.ts`) stay isolated from `./src/index.ts`; the existing `s3mini` entry already shows provider imports are confined to subpaths. Keep `node:sqlite`, `node:fs/promises`, `node:crypto`, `node:path` out of `src/index.ts` and all core files. Verify the built `dist/database/local.js` retains `node:sqlite` as an external import (tsdown marks `node:*` builtins external) rather than bundling anything.
- **Alternatives considered:**
  - *JSON file with atomic write* (`writeFile(tmp)` + `rename` on each mutation): zero-dependency and works on older Node, but no transactions/locking, rewrites the whole file per change, and concurrent dev requests/HMR can race (`rename` is atomic per file, not read-modify-write). Acceptable for a tiny placeholder-only store, but loses the already-proven `SqlDriver` reuse and asset metadata table.
  - *Existing `createSqlRepository` + user-supplied driver*: users could wire a local file SQLite driver themselves or already use D1/Turso; that keeps the core small but fails the zero-config local-dev goal (they still write a driver in every example).
  - *Keep memory ephemeral*: simplest, but content resets on every dev restart/HMR, which is the reported pain. Keep `createMemoryRepository` for tests/ephemeral use; add a persistent local adapter alongside it.

**Recommendation for §2:** ship a Node-only `node:sqlite`-backed repository subpath that composes the existing `SqlDriver` / `createSqlRepository`, e.g. `@raurus/server/database/local` exporting `createLocalRepository(options?: { path?: string })` (or `localRepository`), defaulting to a project-local file such as `.data/raurus.sqlite` (resolved from `process.cwd()`). Return a `ContentRepository` (optionally with `close()`) that lazily opens `DatabaseSync(path)` and memoizes schema initialization already handled by `sql.ts`. Document Node 22.5+ and experimental status; keep memory repository unchanged. Because a dev server reload can create duplicate module/database connections under HMR, either document a module singleton in the app or make the adapter cache the connection on `globalThis` keyed by resolved path (dev-only) and expose `close()` for tests.

## 3. Local filesystem storage implementation details

Verified against Node 26 docs and the duplicated `examples/*/lib/local-storage.ts`:

- **Reading files as Web streams:** `FileHandle.readableWebStream({ autoClose?: boolean })` returns a byte-oriented `ReadableStream` (added v17, marked stable in v24/v22.17, option for `'bytes'` stream removed in v23.8/v22.15 — always bytes; `autoClose` defaults false; throws if called more than once or after handle closed) — `https://nodejs.org/api/fs.html#filehandlereadablewebstreamoptions`. `Readable.toWeb(createReadStream(...))` is also available (added v17, stable v24/v22.17; optional `type: "bytes"` added v25.4/v24.14) — `https://nodejs.org/api/stream.html#streamreadabletowebstreamreadable-options`. `new Response(bytes).body` (current example) works with no Node stream API but buffers the whole file via `readFile` (`local-storage.ts:154-166`).
- **Does streaming matter for `getObject`?** `StoredObject.body` is `ReadableStream<Uint8Array> | null` and the router forwards it directly with `content-type`/`content-length`/`etag` headers (`router.ts:307-345`). Local dev files are capped at `upload.maxBytes` (default 10 MiB), so buffering is not a performance problem for typical images; streaming with `open()` + `readableWebStream({ autoClose: true })` avoids holding a large file in memory and is the right implementation for the seam, but must handle `FileHandle` closure/errors and `ENOENT`. Simpler retention of `readFile` is acceptable for a first local adapter, with streaming as a follow-up if needed. `etag` can remain `null` (router omits header when null) or be derived from `stat` size/mtime.
- **Path-traversal safe resolution:** the example validates the key before `resolve(root, ...segments)`: rejects empty key and any segment that is empty, `.` or `..`, then checks `resolve(root, ...segments).startsWith(rootPrefix)` where `rootPrefix` has a trailing `sep` (`local-storage.ts:51-69`). This is the right lexical guard for keys generated by the router (`assets/{uuid}.{ext}`, `router.ts:228-233`). Decode each URL path segment separately in `handleUploadRequest` with `decodeURIComponent` in a `try` (malformed encoding → 400), then re-validate; `/` inside a segment stays encoded and does not create traversal. Symlinks inside the storage root are trusted local state; for extra safety use `realpath` after creation/resolve if symlinks can exist. Upload writes should write to a temp file in the target directory then `rename` atomically rather than `writeFile` directly, so a concurrent `headObject`/`getObject` never sees a partial image (current example writes directly, `local-storage.ts:245-246`).
- **HMAC-signed short-lived PUT URLs:** the example signs `key\ncontentType\nexpiresAt` with `createHmac("sha256", secret).digest("base64url")`, compares with `timingSafeEqual` on equal-length buffers, and checks expiry (`expiresAt < Date.now()`), method `PUT`, key validity, and that the `Content-Type` request header matches the signed value (`local-storage.ts:77-95, 107-123, 207-222`). `node:crypto` `timingSafeEqual` requires equal-length buffers (hence the length guard; cite `https://nodejs.org/api/crypto.html#cryptotimingsafeequalequala`). This prevents arbitrary overwrite of files under the upload root and matches S3 presign semantics. The URL is relative, so it works only same-origin; local dev is same-origin.
- **Upload size limits:** current example checks `Content-Length` early, then reads `await request.arrayBuffer()` and checks actual byte length (`local-storage.ts:224-238`). If `Content-Length` is absent/chunked, the entire body is buffered before the limit is enforced; for local dev this is bounded by the user's own browser, but a streaming byte counter aborting past `maxBytes` is safer and avoids memory spikes. It should also enforce the same limit server-side through `upload.maxBytes` as discussed in §1.
- **Content type derivation:** current adapter derives `StoredObject.contentType` from the key extension via a tiny map (`.avif`, `.gif`, `.jpeg`, `.jpg`, `.png`, `.webp`), falling back to `application/octet-stream` (`local-storage.ts:34-41, 73-74`). The router derives keys from the validated MIME (`extensionForType`, `router.ts:47-61, 228`), so the round trip is exact for allowed image types; unknown future types become octet-stream unless the map is expanded or metadata (sidecar `.json`/SQLite) is stored. Keeping the extension map in the adapter is sufficient for local dev; document that non-image types need mapping.
- **HMR / signing secret invalidation:** `const signingSecret = options.signingSecret ?? crypto.randomUUID()` (`local-storage.ts:104`) generates a new process-local secret on every module load. A Vite dev reload/HMR that re-evaluates the module invalidates outstanding signed URLs (403), and multiple dev workers/processes would have different secrets. For zero-config local dev, either (a) document an env var (e.g. `RAURUS_SIGNING_SECRET`) forwarded into `signingSecret`, or (b) default to a secret persisted in the storage directory (random-once file with `0600`, or a stable dev-only default when `RAURUS_SIGNING_SECRET` is unset). A fixed random persisted secret keeps URLs valid across HMR/restart without requiring config; env override is still useful. Note the security scope: local dev adapter only, never a production auth mechanism.
- **What should move into the package adapter:** everything in `examples/*/lib/local-storage.ts` — filesystem `ObjectStorage` implementation (`headObject`/`getObject`/`deleteObject`), safe key→path resolution, extension→content-type map, HMAC signing/verification, signed `/uploads` PUT handling, size checks, atomic write, and path/secret/maxBytes options. The examples then only import the factory and construct `createRaurusServer`; the duplicated `lib/local-storage.ts` files and manual `handleUploadRequest` pre-check disappear.

## 4. Packaging and API shape

### Core entry stays Web-API-only

`packages/server/src/index.ts` currently exports `createRaurusServer`, types, `createMemoryRepository`, `createSqlRepository`, and `ObjectStorage` types; `node_modules` imports are banned in core by the package's `AGENTS.md` ("Only Web APIs are used in the core module (`Request`, `Response`, `ReadableStream`, `crypto.randomUUID`)"). The capability interface (`UploadHandlingStorage`, `handleUploadRequest(request, options)`) uses only Web `Request`/`Response` and stays in core (`src/storage/types.ts`, re-exported from `index.ts`). The server wiring (type guard + call in `fetch`) is also Web-only. All Node built-ins remain in new subpath files:
- `src/storage/local.ts` — `node:crypto` (HMAC), `node:fs/promises`, `node:path`.
- `src/database/local.ts` — `node:sqlite`, plus existing `createSqlRepository` (which is Web-only and already in core).

### Subpaths and export names

Existing pattern: storage adapter factories named `xxxStorage` (`s3miniStorage`, `r2Storage`, `s3Storage`) in `@raurus/server/storage/s3mini`; database factories named `xxxRepository` for provider clients (`d1Repository`, `tursoRepository`, `postgresRepository`, `mongoRepository`) and `createX` for generic stores (`createMemoryRepository`, `createSqlRepository`) in `@raurus/server/database/*`. Recommended:

- `@raurus/server/storage/local` → `localStorage(options: LocalStorageOptions): LocalStorage` (or keep `createLocalStorage` as the exported factory; choose one — see naming note below), plus `LocalStorage extends UploadHandlingStorage` and `LocalStorageOptions { directory?: string; signingSecret?: string; maxBytes?: number }` (defaults: `.data/uploads` resolved from cwd, random/persisted secret, 10 MiB). `UploadHandlingStorage` is defined in core `storage/types.ts`.
  - Naming: `localStorage` matches the `*Storage` adapter convention, while `LocalStorage`/`LocalStorageOptions` type names do not collide. The caveat is shadowing the Web `localStorage` global in imports; since this subpath is server-only, `localStorage as localFilesystem` or the name `filesystemStorage` avoids confusion. Keep the existing example name `createLocalStorage` if minimizing churn is preferred; either is a one-line import change. Recommendation: export **`localStorage`** for consistency with `s3miniStorage`/`r2Storage`/`s3Storage`, and mention the global-shadowing caveat in the JSDoc; document an alias-free import (`import { localStorage } from "@raurus/server/storage/local"`).
- `@raurus/server/database/local` → `createLocalRepository(options?: LocalRepositoryOptions): LocalRepository` (or `localRepository`), where `LocalRepository extends ContentRepository` (plus optional `close(): void`) and options `{ path?: string }` defaults to `.data/raurus.sqlite`. `create*` matches `createMemoryRepository`/`createSqlRepository` because the adapter opens the DB itself rather than accepting a provider client. Keep implementation on `createSqlRepository`, export no extra driver unless tests need it (tests can use the existing sqlite driver helper or pass a `DatabaseSync` path `:memory:`).
- No combined entry is required; examples import the two subpaths. If desired later, `@raurus/server/local` could re-export both Node-only factories as a convenience entry, but its Node-only nature would be the same and it would not be importable in Workers/browser; a separate subpath for each matches existing granularity.

### Build and package metadata

- `packages/server/vite.config.ts` `pack.entry` is a manual list (`./src/index.ts`, storage s3mini, database memory/d1/turso/postgres/mongo/sql). Add `./src/storage/local.ts` and `./src/database/local.ts`.
- `packages/server/package.json` `exports` currently enumerates each subpath (`./storage/s3mini`, `./database/memory`, ...) plus `./package.json`; add:
  - `"./storage/local": "./dist/storage/local.js"`
  - `"./database/local": "./dist/database/local.js"`
  Note `vp pack`'s `customExports` only adds `./package.json`; the explicit `exports` map in `package.json` is the source of truth for subpath resolution here and must be updated in the same commit (or `vp pack` regenerates/maintains it — check the generated diff after building). Keep `pack.platform: "neutral"` and `pack.deps.neverBundle: ["s3mini"]` unchanged; `node:*` imports in the two new entries stay external/isolated.
- Examples shrink to thin routes: `lib/raurus-server.ts` / `src/lib/raurus-server.ts` constructs
  ```ts
  const server = createRaurusServer({
      storage: localStorage({ /* defaults or env overrides */ }),
      database: createLocalRepository({ path: ".data/raurus.sqlite" }),
      upload: { maxBytes: 10 * 1024 * 1024 },
  });
  ```
  and the route files (`app/api/raurus/[...path]/route.ts`, `src/routes/api/raurus/$.ts`) call `server.fetch(request)` directly; delete both duplicated `lib/local-storage.ts` files and the pre-check wrapper. If the capabilities are hooked in `createRaurusServer.fetch`, `createVinextRaurusBackend`/`createTanStackStartRaurusBackend` can either disappear (route creates the server once) or return just `{ server }`.

### Documentation updates

- `docs/adr/0002-fetch-first-backend-server.md`: document the new optional request-handling capability on storage and that local storage/repository adapters are Node-only subpaths; correct the blanket "uses Web APIs only" claim to apply to core while adapters may use Node built-ins; add local dev upload handling to the upload flow and mounting notes (upload path under `path` prefix, resolved from server config); note Node 22.5+/`node:sqlite` experimental status and that optional pending assets now persist locally.
- `packages/server/AGENTS.md`: add `src/storage/local.ts` / `src/database/local.ts` to Layout, note Node-only subpaths and `node:sqlite` requirement, update upload flow/behavior (storage capability handled by `server.fetch`, `uploadPath`/`maxBytes` passed from server), update standards (node built-ins only in subpaths, add exports/entries), and test notes.
- `examples/vinext/AGENTS.md`, `examples/vinext/README.md`, `examples/tanstack-start/AGENTS.md`, `examples/tanstack-start/README.md`: replace `.data/uploads` + memory content descriptions with `@raurus/server/storage/local` and `@raurus/server/database/local` persisted content/uploads under `.data/`; remove the documented local-storage file pattern. Each example's own `.gitignore` already ignores `.data`; root `.gitignore` does not, so keep the ignore local to the examples.
- Changeset at `.changeset/*.md`: add a minor changeset for `@raurus/server` describing the optional upload-handling capability and the two new Node-only adapters. (Root AGENTS requires Changesets for public changes; release workflow publishes from main.)
- `.github/workflows/ci.yml`: Node 24 already supports unflagged `node:sqlite`; no workflow change strictly needed, but if the adapter declares Node 22.5+ minimum, note it in package README/AGENTS. If CI ever tests Node 20, local adapter tests must be gated or Node bumped.

## Recommendation

**Minimal seam widening (exact type changes):**

```ts
// packages/server/src/storage/types.ts
export interface UploadRequestOptions {
    uploadPath: string;   // e.g. "/api/raurus/uploads", resolved by server from path
    maxBytes: number;     // upload.maxBytes, same limit as completion check
}

export interface UploadHandlingStorage extends ObjectStorage {
    /** Handles a signed direct-upload PUT. Returns null when unrelated. */
    handleUploadRequest: (request: Request, options: UploadRequestOptions) => Promise<Response | null>;
}

export const isUploadHandlingStorage = (
    storage: ObjectStorage
): storage is UploadHandlingStorage =>
    typeof (storage as Partial<UploadHandlingStorage>).handleUploadRequest === "function";

// CreateUploadUrlInput gains optional mount path for relative local URLs:
export interface CreateUploadUrlInput {
    key: string;
    contentType: string;
    expiresIn: number;
    uploadPath?: string;
}
```

- `RaurusServerOptions.upload` gains optional `path?: string` (relative to `basePath`, default `/uploads`; resolved to `${basePath}/uploads`). `createRaurusServer` passes `uploadPath` in the `CreateUploadUrlInput` and in `UploadRequestOptions`, so the adapter and server can never disagree. S3/R2 adapters ignore `uploadPath`.
- `createRaurusServer.fetch` calls `storage.handleUploadRequest(request, { uploadPath, maxBytes: upload.maxBytes })` before `handler.handle` when the storage capability is present; non-null responses return immediately. This bypasses the JSON `maxBodyBytes` body-limit plugin and its 1 MiB cap, works regardless of `docs` plugin setup, and needs no per-example wrapper.
- No other core changes: keep `createMemoryRepository`, `createSqlRepository`, and existing adapters untouched.

**What ships in `@raurus/server`:**
- Core: `UploadHandlingStorage`, `UploadRequestOptions`, type guard, `CreateUploadUrlInput.uploadPath?`, `UploadOptions.path?`, server wiring in `fetch`.
- `@raurus/server/storage/local`: `localStorage`/`createLocalStorage` implementing `ObjectStorage & UploadHandlingStorage` with options `{ directory?, signingSecret?, maxBytes? }`; filesystem path validation, HMAC-signed short-lived PUT URLs, `handleUploadRequest`, streaming or buffered `getObject`, `headObject`, `deleteObject`, `publicUrl` omitted (private proxy route). Defaults make local dev zero-config (`.data/uploads`, persistent/env secret, 10 MiB).
- `@raurus/server/database/local`: `createLocalRepository` (or `localRepository`) using `node:sqlite` `DatabaseSync` + `createSqlRepository`; options `{ path? }` defaulting to `.data/raurus.sqlite`; Node >=22.5 documented.

**What remains app code:** middleware/auth wrapping, choosing directories/env, framework route files (thin one-liners forwarding `server.fetch`), deployment storage/database adapters (S3/R2/D1/Turso/Postgres/Mongo), and production cleanup jobs. The examples stop owning storage implementations entirely.

**Zero-config local dev UX:**
```ts
// route file or lib
import { createRaurusServer } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { localStorage } from "@raurus/server/storage/local";

const server = createRaurusServer({
    storage: localStorage(),
    database: createLocalRepository(),
});
export const PUT = (request: Request) => server.fetch(request);
```
Uploads persist in `.data/uploads`, placeholder/asset metadata persists in `.data/raurus.sqlite` across restart/HMR, the API docs remain at `/api/raurus/docs`, and the browser PUTs to `/api/raurus/uploads/...` handled by `server.fetch` itself. (Optionally an example can keep explicit `path`/`upload.maxBytes` overrides; zero-config defaults cover the common case.)

**Tradeoffs and risks:**
- **Node version / stability:** `node:sqlite` needs Node 22.5+, is experimental before 25.7 (release candidate from 25.7); CI is Node 24 with types from 26. It is isolated to `database/local` so core/other adapters and Workers users are unaffected, but local dev docs must state the requirement and that the module is Node-only. `storage/local` similarly depends on Node `fs`/`crypto`/`path` and is not Workers/browser compatible.
- **Workers/bundlers:** importing either local subpath in a Worker resolves `node:sqlite` to Cloudflare's non-functional stub (after `2026-01-29` with default `nodejs_compat`) and throws on use; subpath isolation is essential. Browser bundles must never import local subpaths (server-only files); examples' route code only runs server-side.
- **Secret/HMR:** generating a random signing secret per module instance breaks outstanding URLs across HMR/restarts and across multiple worker processes; default to a persisted stable local secret or env override. Keep the secret out of committed files if `.data` is shared.
- **Upload handling/pending cleanup:** `handleUploadRequest` is now part of server wiring, so uploads persist even if a client never calls `completeAsset`; pending `AssetRecord`s and orphaned files accumulate in `.data` across dev sessions. The ADR already lists pending cleanup as future work; for local dev document deleting `.data` to reset, and consider a later optional prune method on the repository/capability (not required for phase 1).
- **Body limits/streaming:** `upload.maxBytes` must be passed from server to the capability (avoid two configs) and enforced while streaming or via `Content-Length` + actual count; pre-handler interception avoids the oRPC `BodyLimitPlugin` 1 MiB wrapper, but beware frameworks that buffer request bodies before invoking the route (local images are small).
- **Relative URL scope:** root-relative upload URLs assume same-origin frontend/API; cross-origin local setups would need an absolute base URL option/request origin, deferred until needed.
- **oRPC beta coupling avoided:** chosen capability method does not depend on `StandardHandlerPlugin` / `routingInterceptors` internals, so oRPC beta upgrades are less likely to break local uploads; the alternative plugin design is documented above if a future release wants uploads fully inside the oRPC handler.

**Phased implementation sketch:**
1. Core seam: add `UploadHandlingStorage`/`UploadRequestOptions`/guard and `CreateUploadUrlInput.uploadPath?`, `UploadOptions.path?`; wire `handleUploadRequest` into `createRaurusServer.fetch`; add focused handler tests with a fake handling storage (pre-handler interception, path, maxBytes, unmatched pass-through).
2. `@raurus/server/storage/local`: move the duplicated example adapter into `src/storage/local.ts` (rename path/options to server-supplied `uploadPath`, add atomic write, stable secret default, optional streaming `getObject`); add subpath entry/export and unit tests (signature expiry/tamper, traversal keys, size limit, PUT → head/get/delete round trip).
3. `@raurus/server/database/local`: add `src/database/local.ts` wrapping `DatabaseSync` in `SqlDriver` + `createSqlRepository`; entry/export; tests with temp dir/`:memory:` and file persistence across reopen; document Node 22.5+.
4. Migrate examples: delete duplicated `local-storage.ts`, construct `createRaurusServer` with local adapters in `raurus-server.ts`/route, simplify routes to `server.fetch`; update example AGENTS/README, root `.gitignore` `.data`, package `AGENTS.md`, ADR-0002, and add changeset.
5. Verification: `pnpm --filter @raurus/server test`, typecheck, build (`vp pack`), `vp check`; run one example dev flow for upload → complete → reload persistence; verify built subpaths retain `node:*` imports and core `dist/index.js` has no Node built-ins.

## References

- Node.js SQLite API (`node:sqlite` added v22.5.0; unflagged v22.13/v23.4; release candidate v25.7.0; stability 1.2): <https://nodejs.org/api/sqlite.html#sqlite>
- Node.js `FileHandle.readableWebStream` (added v17, stable v24/v22.17, `autoClose`): <https://nodejs.org/api/fs.html#filehandlereadablewebstreamoptions>
- Node.js `Readable.toWeb` (added v17, stable v24/v22.17): <https://nodejs.org/api/stream.html#streamreadabletowebstreamreadable-options>
- Node.js `crypto.timingSafeEqual`: <https://nodejs.org/api/crypto.html#cryptotimingsafeequalequala>
- Cloudflare Workers Node.js compatibility (node:sqlite stub, `nodejs_compat`): <https://developers.cloudflare.com/workers/runtime-apis/nodejs/#non-functional-stub-modules>
- Vite+ Pack / tsdown (`vp pack`, `platform: "neutral"`): <https://viteplus.dev/guide/pack>
- oRPC plugins and OpenAPI handler docs (reference for the installed beta behavior; exact behavior verified in `node_modules/.pnpm/@orpc+server@2.0.0-beta.55/.../dist/adapters/standard/handler.js`, `plugins/request-limit.js`, and `@orpc+openapi@2.0.0-beta.55/.../plugins/openapi-reference.js`): <https://orpc.dev/docs/plugins/openapi-reference>, <https://orpc.dev/docs/openapi/openapi-handler>
- Repository ADR and package docs: `docs/adr/0002-fetch-first-backend-server.md`, `packages/server/AGENTS.md`, `packages/server/src/storage/types.ts`, `packages/server/src/database/types.ts`, `packages/server/src/database/sql.ts`, `examples/*/lib/local-storage.ts`.
