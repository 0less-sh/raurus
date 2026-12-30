# TanStack Start on Cloudflare Example

TanStack Start example built with Vite+ and deployed on Cloudflare Workers with D1 and R2, using `@raurus/tstart-react` (which re-exports the `@raurus/react` client API and stylesheet) and the Cloudflare adapters in `@raurus/server`. `@tanstack/react-start` and `@tanstack/react-router` are installed directly here because they are peer dependencies of `@raurus/tstart-react`. Dark mode is the default (`<html className="dark">` with Tailwind's class-based `dark` variant). The app owns its own **Site theme: Dark/Light** switcher in the header that toggles the `.dark` class and persists `app-theme` in `localStorage`; this is separate from Raurus UI theme switching (`data-raurus-theme`/`raurus.theme`) in the Drawer and Admin Dashboard.

The example ships six linked static pages (`/`, `/features`, `/pricing`, `/guide`, `/about`, `/contact`) plus a dynamic `/blog/:slug` route using a shared TanStack Router `Link` header rendered once from `src/routes/__root.tsx`. Pages are localized with Paraglide JS (`en` default, `/de/...` localized paths such as `/de/funktionen` and `/de/neuigkeiten/hello-world`), while Page identity stays locale-qualified per canonical route (`/en/...`, `/de/...`) so each locale keeps independent drafts and published content. Each page has its own page-local placeholders so multi-page navigation, editing, and dashboard page selection can be tried end to end.

## Setup

- Copy `.env.example` to `.env` and replace the secrets. `.env` feeds local `cf dev` and can seed deployments with `cf deploy --secrets-file .env`.
- `cloudflare.config.ts` binds D1 `DB` (content and auth metadata), R2 `UPLOADS` (uploaded images), `BETTER_AUTH_SECRET`, `RAURUS_SIGNING_SECRET`, and optional `RAURUS_SETUP_TOKEN`, and sets the Worker entrypoint to `./src/server.ts` so Paraglide middleware runs before TanStack Start in workerd. `src/lib/appenv.ts` validates bindings with `@t3-oss/env-core` and ArkType, precompiled at build time with `@ark/aot` (`precompile.vite()` in `vite.config.ts`; `ark.json` disables whole-program pruning for this app's bundled server dependency).

## Backend

`src/lib/raurus.ts` composes one handler with `createRaurus({ content: d1Repository(cloudflareEnv.DB), authDatabase: cloudflareEnv.DB, storage: r2BucketStorage(...), baseURL: (request) => new URL(request.url).origin, ... })`. The request-derived origin supports local dev, previews, `workers.dev`, and custom domains. Both route files (`[_]raurus/route.ts` for exact `/_raurus` and `[_]raurus/$.ts` for nested paths) forward to `raurus.fetch(request)`: `createRaurus` dispatches `/_raurus/api` to the content API (signed same-origin uploads handled by `r2BucketStorage`; docs gated to the owner) and `/_raurus` to the admin surface (setup, login, forgot/reset password, dashboard, session, logout). `src/routes/__root.tsx` loads a published page snapshot with `loadRaurusStartSnapshot` in a root route loader and seeds `ExampleRaurusStartProvider`; it runs inside `workerd` with the D1/R2 adapters and no Node-only imports.

## Localization and dynamic routes

- Paraglide JS is configured by `project.inlang/settings.json` and the flat underscore message catalogs for site content and navigation in `messages/en.json` and `messages/de.json`. Raurus interface copy is English-only. Generated `src/paraglide/` output is gitignored.
- `src/server.ts` wraps the TanStack Start server handler with `paraglideMiddleware` using the original request; `cloudflare.config.ts` points the Worker entrypoint at `./src/server.ts` (keeping the package server entry directly would bypass the middleware and redirect localized paths to English). `src/router.tsx` configures `rewrite.input = deLocalizeUrl` and `rewrite.output = localizeUrl`; `vite.config.ts` maps localized paths such as `/de/funktionen` ↔ `/features` and `/de/neuigkeiten/:slug` ↔ `/blog/:slug` and excludes `/_raurus` admin/API routes from Paraglide routing.
- `src/i18n/page-paths.ts` builds the locale-qualified Page path policy (`/en/...`, `/de/...` canonical route ids) with `@raurus/paraglide` (`createParaglideRaurusPagePaths` reading the generated Paraglide `deLocalizeUrl`/`localizeUrl` helpers), and `src/components/raurus-start-provider.tsx` passes the resolved locale and Page paths to `RaurusStartProvider`. The app installs the adapter package directly without declaring `@raurus/core`.
- `src/routes/blog.$slug.tsx` is the dynamic URL example: `/blog/hello-world` and `/de/neuigkeiten/hello-world` resolve to separate locale-qualified Pages, so each slug and locale keeps its own Draft and Published placeholders. `src/components/site-nav.tsx` provides localized navigation, locale switcher links, and the app-owned **Site theme: Dark/Light** switcher (`data-app-theme-toggle`, `.dark` on `<html>`, `localStorage["app-theme"]`), which is independent from the Drawer and Admin Dashboard's Raurus UI theme (`data-raurus-theme`, `localStorage["raurus.theme"]`).

## Owner flow

- Open `/_raurus`. Fresh installs redirect to `/_raurus/setup`; enter the token from `RAURUS_SETUP_TOKEN` (or the dev console line when unset) to create the owner.
- Logged-out visits to `/_raurus` or `/_raurus/dashboard` redirect to `/_raurus/login`.
- **Forgot password?** sends a one-time reset link through `sendResetPassword`. Development logs the link; production requires a real sender callback.
- Signed-in owners see **Edit page** on normal pages. Clicking it — or double-clicking any editable field in view mode — enters Edit mode (loading draft content; double-click does not select or start editing and is ignored for visitors or when Edit mode is already on) and opens the compact, resizable Drawer, which positions automatically near the selected element (switch it to draggable to pin a position) and remembers its resized size across pages. The Drawer menu also includes a Raurus UI `Theme` switch independent from the app's Site theme, while the Dashboard header has the matching theme button. Edits autosave as drafts; `X` or Escape flushes pending saves and exits Edit mode (Escape closes an open Drawer menu first) while keeping the owner session, `Publish` publishes the page snapshot, **Dashboard** opens `/_raurus` in a new tab, and **Log out** in the Drawer menu asks for confirmation (`Confirm ?`) before ending the owner session. Public reads render published snapshots only. Defaults live in code; edits are stored overrides; Publish promotes saved overrides.
- The admin dashboard fetches pages and selected-page placeholders client-side with TanStack Query. Search placeholders by ID (stored in the dashboard URL as `?q=`, with `?page=` selecting the page), and edit text, image (URL and alt text), and link placeholders inline; changes save drafts until published.

## Scripts

- `pnpm dev` — Cloudflare Vite dev server on port 3000 with local D1/R2 bindings
- `pnpm build` — production Build Output with `cf build`
- `pnpm preview` — preview the production build
- `pnpm deploy` — build and deploy with `cf deploy`
- `pnpm test` — Playwright + Vitest Node E2E suite against `cf dev` with isolated D1/R2 state, including localized dynamic `/blog/hello-world` ↔ `/de/neuigkeiten/hello-world` routing, locale links, localized site content and client navigation, and separate English/German Page drafts
