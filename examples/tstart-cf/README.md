# TanStack Start on Cloudflare Example

TanStack Start example built with Vite+ and deployed on Cloudflare Workers with D1 and R2, using `@raurus/tstart-react` (which re-exports the `@raurus/react` client API and stylesheet) and the Cloudflare adapters in `@raurus/server`. `@tanstack/react-start` and `@tanstack/react-router` are installed directly here because they are peer dependencies of `@raurus/tstart-react`. Dark mode is the default (`<html className="dark">` with Tailwind's class-based `dark` variant).

The example ships six linked pages (`/`, `/features`, `/pricing`, `/guide`, `/about`, `/contact`) using a shared TanStack Router `Link` header rendered once from `src/routes/__root.tsx`. Each page has its own page-local placeholders so multi-page navigation, editing, and dashboard page selection can be tried end to end.

## Setup

- Copy `.env.example` to `.env` and replace the secrets. `.env` feeds local `cf dev` and can seed deployments with `cf deploy --secrets-file .env`.
- `cloudflare.config.ts` binds D1 `DB` (content and auth metadata), R2 `UPLOADS` (uploaded images), `BETTER_AUTH_SECRET`, `RAURUS_SIGNING_SECRET`, and optional `RAURUS_SETUP_TOKEN`. `src/lib/appenv.ts` validates them with `@t3-oss/env-core` and ArkType, precompiled at build time with `@ark/aot` (`precompile.vite()` in `vite.config.ts`; `ark.json` disables whole-program pruning for this app's bundled server dependency).

## Backend

`src/lib/raurus.ts` composes one handler with `createRaurus({ content: d1Repository(cloudflareEnv.DB), authDatabase: cloudflareEnv.DB, storage: r2BucketStorage(...), baseURL: (request) => new URL(request.url).origin, ... })`. The request-derived origin supports local dev, previews, `workers.dev`, and custom domains. Both route files (`[_]raurus/route.ts` for exact `/_raurus` and `[_]raurus/$.ts` for nested paths) forward to `raurus.fetch(request)`: `createRaurus` dispatches `/_raurus/api` to the content API (signed same-origin uploads handled by `r2BucketStorage`; docs gated to the owner) and `/_raurus` to the admin surface (setup, login, forgot/reset password, dashboard, session, logout). `src/routes/__root.tsx` loads a published page snapshot with `loadRaurusStartSnapshot` in a root route loader and seeds `RaurusStartProvider`; it runs inside `workerd` with the D1/R2 adapters and no Node-only imports.

## Owner flow

- Open `/_raurus`. Fresh installs redirect to `/_raurus/setup`; enter the token from `RAURUS_SETUP_TOKEN` (or the dev console line when unset) to create the owner.
- Logged-out visits to `/_raurus` or `/_raurus/dashboard` redirect to `/_raurus/login`.
- **Forgot password?** sends a one-time reset link through `sendResetPassword`. Development logs the link; production requires a real sender callback.
- Signed-in owners see **Edit page** on normal pages. Clicking it enters Edit mode (loading draft content) and opens the compact, resizable Drawer, which positions automatically near the selected element (switch it to draggable to pin a position) and remembers its resized size across pages. Edits autosave as drafts; `X` flushes pending saves and exits Edit mode, `Publish` publishes the page snapshot, **Dashboard** opens `/_raurus` in a new tab, and **Log out** in the Drawer menu asks for confirmation (`Confirm ?`) before ending the owner session. Public reads render published snapshots only. Defaults live in code; edits are stored overrides; Publish promotes saved overrides.
- The admin dashboard fetches pages and selected-page placeholders client-side with TanStack Query. Search placeholders by ID (stored in the dashboard URL as `?q=`, with `?page=` selecting the page), and edit text, image (URL and alt text), and link placeholders inline; changes save drafts until published.

## Scripts

- `pnpm dev` — Cloudflare Vite dev server on port 3000 with local D1/R2 bindings
- `pnpm build` — production Build Output with `cf build`
- `pnpm preview` — preview the production build
- `pnpm deploy` — build and deploy with `cf deploy`
- `pnpm test` — Playwright + Vitest Node E2E suite against `cf dev` with isolated D1/R2 state
