# TanStack Start Example

TanStack Start example built with Vite+ and `@raurus/react` + `@raurus/auth`.

## Owner flow

- Open `/_raurus`. On a fresh install it redirects to `/_raurus/setup`; enter the setup token from `RAURUS_SETUP_TOKEN` (or the dev console line when unset) and create the owner account. Setup signs you in and opens `/_raurus/dashboard`.
- Visiting `/_raurus` or `/_raurus/dashboard` while logged out redirects to `/_raurus/login`; after login the admin surface shows the page list and Placeholder overview.
- The login page's **Forgot password?** flow sends a one-time reset link through `sendResetPassword`. Local development logs the link to the server console; production must configure a real sender callback.
- On normal pages, a signed-in owner sees the floating **Edit page** launcher. Clicking it enters Edit mode and opens the Drawer; use the Drawer's `X` to flush saves and exit Edit mode, or **Dashboard** to open the admin surface in a new tab.

## Backend routes

- `src/routes/[_]raurus/api/$.ts` mounts the `@raurus/server` fetch handler at `/_raurus/api` (Scalar docs at `/_raurus/api/docs`, gated to the owner). The server uses `@raurus/auth`'s authorizer so public page/asset reads work while Placeholder and asset writes require a session.
- `src/routes/[_]raurus/route.ts` and `src/routes/[_]raurus/$.ts` mount the `@raurus/auth` admin handler at `/_raurus`. `[_]` escapes the leading underscore so TanStack Router emits the literal `/_raurus` segment instead of a pathless layout. Routes include setup, login, forgot/reset password, dashboard, session, and logout.
- `src/lib/env.ts` validates server environment variables with `@t3-oss/env-core` and ArkType before the backend starts; local defaults live in `.env.example` and the gitignored `.env`. Local development persists content and asset metadata to `.data/raurus.sqlite` (`RAURUS_DATABASE_PATH`), auth users/sessions to `.data/raurus-auth.sqlite` (`RAURUS_AUTH_DATABASE_PATH`), and uploads to `.data/uploads` (`RAURUS_STORAGE_DIR`). Set `BETTER_AUTH_URL` (default `http://localhost:3000`), `BETTER_AUTH_SECRET` (minimum 32 characters), `RAURUS_SIGNING_SECRET` if needed, and optionally `RAURUS_SETUP_TOKEN` for non-local deployments. `src/lib/raurus-server.ts` uses a development console password-reset sender unless `NODE_ENV=production`. See [environment variables](../../docs/environment.md) for production requirements.
- `RaurusPageProvider` loads page Placeholders and the session before mounting the Provider, debounces placeholder saves, and uploads images through `POST /assets` → signed PUT → `/complete`.

## Scripts

- `pnpm dev` — start the Vite+ dev server on port 3000
- `pnpm build` — build production output with Vite+
- `pnpm preview` — preview the production build
