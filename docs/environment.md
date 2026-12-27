# Environment variables

Raurus packages are configured through explicit options and read no environment variables of their own: `@raurus/server`'s `createRaurus`/`createRaurusAuth` take `baseURL`, `secret`, `authDatabase`, `setupToken`, `sendResetPassword`, and adapter options; `@raurus/react` defaults endpoints to `/_raurus/api` and `/_raurus`; `@raurus/local` and `@raurus/local-react` take only browser-storage and component options. The server local object-storage adapter (`storage/local`) has a `RAURUS_SIGNING_SECRET` fallback. Example apps validate environment variables in their `appenv.ts` modules (with `@t3-oss/env-core` and ArkType) before passing them as options. Empty strings are treated as undefined; invalid values fail when the env module loads.

## Production configuration

Pass `baseURL` and `secret` (both required for auth) plus `authDatabase` and optional `setupToken`/`sendResetPassword` to `createRaurus` (or `createRaurusAuth` for low-level composition). Example apps map these variables:

| Environment variable | `createRaurus` / `createRaurusAuth` option | Required | Validation | Purpose |
| --- | --- | --- | --- | --- |
| `BETTER_AUTH_URL` | `baseURL` | Yes for the Node example | URL | Public site origin for Better Auth, setup/reset links, cookies, and trusted-origin checks. Cloudflare examples resolve it from each request origin. |
| `BETTER_AUTH_SECRET` | `secret` | Yes | String, at least 32 characters | Signs Better Auth sessions/tokens. Generate with `openssl rand -base64 32`. Development defaults are not for production. |
| `RAURUS_SETUP_TOKEN` | `setupToken` | Optional (recommended); declared secret binding in Cloudflare examples | Non-empty string | One-time token for claiming the first owner at `/_raurus/setup`. If omitted, one is generated and its setup URL is printed once to the console. |
| `RAURUS_SIGNING_SECRET` | `signingSecret` for server local storage / Cloudflare R2 bucket storage | Optional for server local storage; required as a binding in Cloudflare examples | Non-empty string | HMAC secret for server local upload URLs (`storage/local` also reads `RAURUS_SIGNING_SECRET` as a fallback). If omitted, the server local adapter persists `<storage directory>/.signing-secret`. |
| `RAURUS_STORAGE_DIR` | `directory` for server local storage | Optional | Non-empty string | Server upload directory used by the Node example (default `.data/uploads`). |
| `RAURUS_DATABASE_PATH` | `path` for server local repository | Optional | Non-empty string | Server-local SQLite file used by the Node example for content and shared auth tables (default `.data/raurus.sqlite`). |

Browser password recovery is configured in code with `sendResetPassword` (`to`, `name`, `token`, `url`, `expiresInSeconds`); no environment variable is read for the sender. Without it, `/_raurus/forgot-password` returns a "not configured" notice and the login page hides the recovery link. See [ADR-0004](adr/0004-browser-password-recovery.md).

Production example:

```bash
BETTER_AUTH_URL=https://www.example.com
BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
RAURUS_SETUP_TOKEN="$(openssl rand -hex 32)" # recommended for first setup
RAURUS_SIGNING_SECRET="$(openssl rand -base64 32)" # only if using the server local storage adapter
```

## Example app variables

The Node example app in `examples/tstart` reads these from `process.env`/`.env` and passes them to `createRaurus`. Local defaults cover paths and development auth; none is needed when running the core library directly. Content and auth tables share `.data/raurus.sqlite` through `repository.database`. `examples/tstart` reads `.env` through Vite+. `examples/plain-html-no-server` and `examples/react-no-server` read no environment variables and use `@raurus/local` to persist Local content and Local assets in browser IndexedDB; browser storage limits, per-origin scope, and eviction risk apply.

The Cloudflare examples in `examples/vinext` and `examples/tstart-cf` read secrets from `cloudflare:workers` bindings declared in `cloudflare.config.ts` (`BETTER_AUTH_SECRET`, `RAURUS_SIGNING_SECRET`, `RAURUS_SETUP_TOKEN`, and `NODE_ENV`). They derive `baseURL` from each request; copies of `.env.example` (gitignored `.env`) seed local `cf dev` and `cf deploy --secrets-file`.

| Variable | Default (TanStack Start) | Purpose |
| --- | --- | --- |
| `RAURUS_STORAGE_DIR` | `.data/uploads` | Server upload directory passed to `createLocalStorage`. |
| `RAURUS_DATABASE_PATH` | `.data/raurus.sqlite` | Server-local SQLite file for the content repository and shared auth database (`createLocalRepository().database`). |
| `BETTER_AUTH_URL` | `http://localhost:3000` | Public origin for `createRaurus` in the Node example. |
| `BETTER_AUTH_SECRET` | Development secret (56+ characters) | Development signing secret; override in production. |
| `RAURUS_SETUP_TOKEN` | Unset (generated and printed once) | Optional fixed first-owner setup token. |
| `RAURUS_SIGNING_SECRET` | Unset (persisted in the storage directory) | Optional local upload URL signing secret. |
| `NODE_ENV` | `development` in example `.env` files | When `production`, examples disable their development console reset-email sender; supply a real `sendResetPassword` callback instead. |

`examples/vinext` and `examples/tstart-cf` use Cloudflare bindings instead: `cloudflare.config.ts` declares D1 `DB` and R2 `UPLOADS`, while `.env.example` lists required secrets `BETTER_AUTH_SECRET` (minimum 32 characters), `RAURUS_SIGNING_SECRET`, and `RAURUS_SETUP_TOKEN`; `NODE_ENV` is a text binding set by the config `mode`.

## Where env is validated

- `packages/server/src/env.ts` — server local storage fallback (`RAURUS_SIGNING_SECRET`).
- `examples/tstart/src/lib/appenv.ts` — Node example app configuration passed to `createRaurus`.
- `examples/vinext/lib/appenv.ts`, `examples/tstart-cf/src/lib/appenv.ts` — Cloudflare Worker bindings passed to `createRaurus`.

The server-backed example apps (`examples/tstart`, `examples/tstart-cf`, `examples/vinext`) include `.env.example` (and a local, gitignored `.env` copy). See the example READMEs: [Vinext](../examples/vinext/README.md), [TanStack Start](../examples/tstart/README.md), [TanStack Start on Cloudflare](../examples/tstart-cf/README.md), [Plain HTML without server](../examples/plain-html-no-server/README.md), and [React without server](../examples/react-no-server/README.md).
