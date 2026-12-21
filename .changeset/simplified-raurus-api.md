---
"@raurus/server": minor
---

Fold `@raurus/auth` into `@raurus/server` and add the minimal `createRaurus` entry.

- `createRaurus({ content, authDatabase, storage, baseURL, secret, ... })` composes the content server and Better Auth admin surface behind one `fetch(request)` that dispatches `path` (default `/_raurus/api`) and `adminPath` (default `/_raurus`). `baseURL` accepts a string or a per-request resolver for Cloudflare Workers/previews; one backend is cached per origin.
- The auth/admin implementation, React JSX admin pages, authorizer, and tests now live under `packages/server/src/auth/`; `@raurus/auth` is removed from the workspace. `createRaurusAuth`, `createRaurusAuthorize`, and `ensureAuthSchema` remain exported from `@raurus/server` for low-level composition.
- `createRaurusServer` also returns its resolved `path`; `createLocalRepository` exposes its underlying `database` (`node:sqlite`) for sharing with Better Auth via `authDatabase`.
- Vinext, TanStack Start, and Cloudflare TanStack Start examples now use `createRaurus` with one shared handler and one local SQLite file, with route files reduced to `raurus.fetch` forwards.
