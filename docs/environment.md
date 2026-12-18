# Environment variables

Raurus packages are configured through explicit options: `@raurus/auth` consumes only parameters (`baseURL`, `secret`, `setupToken`, `sendResetPassword`) and reads no environment variables; `@raurus/server` core needs no environment variables; `@raurus/react` defaults its endpoints to `/_raurus/api` and `/_raurus`. The local storage adapter has a `RAURUS_SIGNING_SECRET` fallback, and the example apps read environment variables in their `env.ts` modules (validated with `@t3-oss/env-core` and ArkType) before passing them as options.

Empty strings are treated as undefined. Invalid values fail validation when the env module is loaded (for example, a malformed `BETTER_AUTH_URL` or a `BETTER_AUTH_SECRET` shorter than 32 characters).

## Production configuration

`@raurus/auth` reads no environment variables. Pass `baseURL` and `secret` (required), plus optional `setupToken` and `sendResetPassword`, directly to `createRaurusAuth`. The example apps validate and map these environment variables in their `env.ts` modules; set them for production deployments of the examples:

| Environment variable | `createRaurusAuth` option | Required | Validation | Purpose |
| --- | --- | --- | --- | --- |
| `BETTER_AUTH_URL` | `baseURL` | Yes | URL | Public origin of the site, for example `https://example.com`. Used for Better Auth base URL, setup/reset links, cookies, and trusted-origin checks. |
| `BETTER_AUTH_SECRET` | `secret` | Yes | String, at least 32 characters | Signs Better Auth sessions and tokens. Generate with `openssl rand -base64 32`. The example dev defaults are not for production. |
| `RAURUS_SETUP_TOKEN` | `setupToken` | Optional (strongly recommended) | Non-empty string | One-time token for claiming the first owner at `/_raurus/setup`. If omitted, `createRaurusAuth` generates a process-local token and prints the setup URL once to the server console; set it explicitly for serverless or non-interactive deployments. It is only needed during first-owner setup. |
| `RAURUS_SIGNING_SECRET` | `signingSecret` for local storage | Optional | Non-empty string | HMAC secret for local upload URLs (`@raurus/server/storage/local` also reads `RAURUS_SIGNING_SECRET` as a fallback). If omitted, local storage creates and persists `<storage directory>/.signing-secret`. Supply it for ephemeral or read-only storage directories. |

Browser password recovery is configured in code with `createRaurusAuth({ sendResetPassword })` (`to`, `name`, `token`, `url`, `expiresInSeconds`); no environment variable is read for the sender. Without that callback, `/_raurus/forgot-password` returns a "not configured" notice and the login page hides the recovery link. See [ADR-0004](adr/0004-browser-password-recovery.md).

Production example:

```bash
BETTER_AUTH_URL=https://www.example.com
BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
RAURUS_SETUP_TOKEN="$(openssl rand -hex 32)" # recommended for first setup
RAURUS_SIGNING_SECRET="$(openssl rand -base64 32)" # only if using local storage
```

## Local example variables

The example apps in `examples/vinext` and `examples/tanstack-start` read these in their `env.ts` modules and pass the auth values to `createRaurusAuth` as options. Local defaults cover paths and development auth; none is needed when running the core library directly.

| Variable | Default (Vinext / TanStack Start) | Purpose |
| --- | --- | --- |
| `RAURUS_STORAGE_DIR` | `.data/uploads` | Local upload directory passed to `createLocalStorage`. |
| `RAURUS_DATABASE_PATH` | `.data/raurus.sqlite` | Local content repository SQLite file passed to `createLocalRepository`. |
| `RAURUS_AUTH_DATABASE_PATH` | `.data/raurus-auth.sqlite` | Auth SQLite file used by the examples. `createRaurusAuth` itself requires a `database` option and does not read this path automatically. |
| `BETTER_AUTH_URL` | `http://localhost:3001` / `http://localhost:3000` | Public origin for `createRaurusAuth` and the trusted origin list. |
| `BETTER_AUTH_SECRET` | Development secret (56+ characters) | Development signing secret; override in production. |
| `RAURUS_SETUP_TOKEN` | Unset (generated and printed once) | Optional fixed first-owner setup token. |
| `RAURUS_SIGNING_SECRET` | Unset (persisted in the storage directory) | Optional local upload URL signing secret. |
| `NODE_ENV` | `development` in example `.env` files | When `production`, the examples disable their development console reset-email sender; supply a real `sendResetPassword` callback instead. |

## Where env is validated

- `packages/server/src/env.ts` — local storage fallback (`RAURUS_SIGNING_SECRET`).
- `examples/vinext/lib/env.ts` and `examples/tanstack-start/src/lib/env.ts` — complete example app configuration passed to `createRaurusAuth`/`createRaurusServer`.

`@raurus/auth` has no env module and reads no environment variables. Both example apps include `.env.example` (and a local, gitignored `.env` copy). See the example READMEs for setup and route mounting: [Vinext](../examples/vinext/README.md) and [TanStack Start](../examples/tanstack-start/README.md).
