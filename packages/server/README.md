# @raurus/server

Fetch-first backend for Raurus page content, asset uploads, and the built-in owner/admin surface. It returns a single Web `fetch` handler that mounts in Node, Bun, Deno, Cloudflare Workers, and other Web-standard runtimes.

## Install

```sh
pnpm add @raurus/server arktype react react-dom
```

`arktype`, `react`, and `react-dom` are peer dependencies. React renders the built-in admin surface HTML, and host apps precompile the package's ArkType definitions with `@ark/aot` via `precompile.vite()`; `@raurus/server` opts into host-app AOT through its package metadata. Storage and database adapters are subpath exports with no runtime driver dependencies.

## Usage

Compose the content API and admin surface with `createRaurus`:

```ts
import { createRaurus } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";

const repository = createLocalRepository({ path: ".data/raurus.sqlite" });

export const raurus = createRaurus({
    content: repository,
    authDatabase: repository.database,
    storage: createLocalStorage({ directory: ".data/uploads" }),
    baseURL: "http://localhost:3000",
    secret: process.env.BETTER_AUTH_SECRET!,
    setupToken: process.env.RAURUS_SETUP_TOKEN,
});

// Mount under a framework catch-all route.
export const fetch = (request: Request) => raurus.fetch(request);
```

On Cloudflare Workers, use the D1 repository and R2 bucket storage adapters with a per-request origin:

```ts
import { createRaurus } from "@raurus/server";
import { d1Repository } from "@raurus/server/database/d1";
import { r2BucketStorage } from "@raurus/server/storage/r2";

export const raurus = createRaurus({
    content: d1Repository(env.DB),
    authDatabase: env.DB,
    storage: r2BucketStorage({ bucket: env.UPLOADS, signingSecret }),
    baseURL: (request) => new URL(request.url).origin,
    secret: env.BETTER_AUTH_SECRET,
});
```

`createRaurus` returns `{ fetch, getPageSnapshot }` and mounts:

- `/_raurus/api` — content API for published reads, Draft writes, Publish, asset uploads, and OpenAPI docs (`/_raurus/api/docs` and `/_raurus/api/spec.json`). Change the prefix with `path`.
- `/_raurus` — built-in Admin surface for owner setup, login, password recovery, dashboard, session status, and logout. Change the prefix with `adminPath`.
- `getPageSnapshot(request, pageId)` — direct published snapshot lookup for server loaders and framework adapters. It returns `canEdit` for the current session and an owner-only `hasUnpublishedDraft` hint.

Public reads are allowed by default. Draft/publish/placeholder/asset mutations and API docs require an authorized owner session (Better Auth integration is built in; `createRaurusAuthorize` provides the default operation policy). Unsafe admin and content requests are protected by same-origin checks and optional `trustedOrigins`. First-owner **Setup** is one-time through `/_raurus/setup` with `setupToken`; there is no public signup. Configure `sendResetPassword` for browser password recovery. `baseURL` and `secret` are required options; packages read no environment variables of their own.

### Low-level server

For a content-only handler without auth/admin composition, use `createRaurusServer({ path, database, storage, upload, docs, authorize, trustedOrigins, allowAnonymousWrites })`, which is auth-free and returns `{ path, fetch }`. Low-level `createRaurusAuth`, `createRaurusAuthorize`, and `ensureAuthSchema` remain exported for custom composition.

### Adapters

- Database repositories: `@raurus/server/database/memory`, `/d1`, `/turso`, `/postgres`, `/mongo`, `/sql`, and Node-only `/local` (`node:sqlite`, exposing its `database` for sharing with Better Auth).
- Object storage: `@raurus/server/storage/s3mini` (`r2Storage`/`s3Storage` presets), `/r2` (`r2BucketStorage` for Cloudflare R2 bindings), and Node-only `/local` for filesystem uploads.
- Page path helpers re-exported from `@raurus/core/page-paths` (`RaurusPagePaths`, path-policy factories, `normalizePageId`).

## Scripts

- `pnpm --filter @raurus/server build` — build `dist/`.
- `pnpm --filter @raurus/server test` — run Node unit tests.
- `pnpm --filter @raurus/server typecheck` — check types.
