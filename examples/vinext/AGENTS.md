# Vinext Example

`vinext` is a vinext App Router app on Vite+ demonstrating `@raurus/react` components. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- App Router lives in `app/`. It uses vinext's Vite plugin without the Next.js or Turbopack CLI dependency.
- `app/layout.tsx` imports `@raurus/react/style.css` before `./globals.css`; page content is wrapped by `RaurusPageProvider` in `app/page.tsx` so Placeholders load before the Provider mounts.
- `app/page.tsx` uses `RaurusEditable` from `@raurus/react` around native HTML elements (`h1`/`p`/`img`/`a`) and `RaurusPageProvider` for page loading, session detection, debounced saves, image uploads, and the owner launcher (`pageId="home"`, `adminPath="/_raurus"`).
- `lib/env.ts` validates server environment variables with `@t3-oss/env-core` and ArkType (`emptyStringAsUndefined: true`), including defaults for local paths, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` (minimum 32 characters), optional `RAURUS_SIGNING_SECRET`/`RAURUS_SETUP_TOKEN`, and `NODE_ENV`. Local config files are `.env` (gitignored) and `.env.example`.
- `vite.config.ts` marks `react-dom` in `serverExternalPackages` so `@raurus/auth` server-rendered admin pages load the Node renderer from vinext route handlers instead of the `react-server` stub.
- `lib/raurus-server.ts` imports `env` and wires `@raurus/auth` (`createRaurusAuth`, `.data/raurus-auth.sqlite` or `RAURUS_AUTH_DATABASE_PATH`, `BETTER_AUTH_URL`/`BETTER_AUTH_SECRET`/`RAURUS_SETUP_TOKEN`, development-only console `sendResetPassword` unless `NODE_ENV=production`), `@raurus/server/storage/local` (`createLocalStorage`, `.data/uploads`, `RAURUS_STORAGE_DIR`, optional `RAURUS_SIGNING_SECRET`), and `@raurus/server/database/local` (`createLocalRepository`, `.data/raurus.sqlite`, `RAURUS_DATABASE_PATH`) into one backend singleton.
- `app/%5Fraurus/api/[[...path]]/route.ts` forwards content `GET`/`POST`/`PUT`/`DELETE` to the `@raurus/server` fetch handler at `/_raurus/api`; the server uses `auth.authorize` (`publicReads` allowed, mutations require the owner session).
- `app/%5Fraurus/[[...path]]/route.ts` exposes the built-in admin surface at the reserved `/_raurus` URL (`%5F` is required because Next treats `_`-prefixed folders as private): setup/login/forgot-password/reset-password/dashboard/session/logout.
- First run: open `/_raurus`; the setup token is in `RAURUS_SETUP_TOKEN` or printed to the dev server console. Setup creates the owner, logs in, and redirects to `/_raurus/dashboard`; later visits go to `/_raurus/login` as needed. Expired setup claims clear automatically.
- Password recovery: the login page's `Forgot password?` link sends a reset URL through `sendResetPassword`. Development logs the URL to the console; production must inject a real sender callback. Resetting revokes existing sessions.
- Owner flow: after login, non-admin pages show the floating `Edit page` launcher. Clicking it opens the Drawer; `X` flushes saves and exits Edit mode; `Dashboard` opens `/_raurus` in a new tab. Saved Placeholders are live (last-write-wins).
- Scripts: `vp dev --port 3001`, `vp build`, `vinext start`.

## Verification

- Build with `pnpm --filter vinext-example build`; run `pnpm --filter vinext-example dev` for browser smoke tests. The generated route table should include `/_raurus/:path*`, `/_raurus/api/:path*`, and `/`.
