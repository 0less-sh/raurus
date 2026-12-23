# TanStack Start on Cloudflare Example

`tstart-cf` is the TanStack Start + React 19 + Tailwind CSS v4 example deployed on Cloudflare Workers with D1 and R2. It demonstrates `@raurus/react` and the single `@raurus/server` entry with Cloudflare adapters. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `cloudflare.config.ts` defines Worker `tstart-cf-example`, the `ssr` entrypoint, compatibility date/flags (`nodejs_compat`), and bindings: D1 `DB`, R2 `UPLOADS`, secrets `BETTER_AUTH_SECRET`/`RAURUS_SIGNING_SECRET`/`RAURUS_SETUP_TOKEN`, and `NODE_ENV`. `@cloudflare/vite-plugin` runs the app in `workerd` for `cf dev`/`cf build`.
- `src/routes/__root.tsx` sets `<html className="dark">` (dark mode default), links `@raurus/react/style.css` (`?url`) before `src/styles.css` (which defines the class-based `dark` variant with `@custom-variant dark`); it also defines a root-route `loader` calling `createServerFn({ method: "GET" }).handler(async () => loadRaurusStartSnapshot(raurus))` and wraps route content in `RaurusStartProvider snapshot={Route.useLoaderData()}`. The loader reads the request pathname and cookies, forwards session `Set-Cookie`, and the provider keys by `usePathname()` and flushes drafts before client navigation via TanStack Router's `useBlocker`. `src/routes/index.tsx` uses `RaurusEditableText`, `RaurusEditableLink`, and `RaurusEditableImage` with direct string children, `as`/`src`/`alt`/`href` props, styling on the editable components, and light base + `dark:` utility pairs.
- `src/lib/env.ts` validates Cloudflare secrets from `cloudflare:workers` with `@t3-oss/env-core` and ArkType: `BETTER_AUTH_SECRET` (minimum 32 characters), `RAURUS_SIGNING_SECRET`, optional `RAURUS_SETUP_TOKEN`, and `NODE_ENV`. Local config files are `.env` (gitignored) and `.env.example`. Run `cf workers types` to regenerate `.cloudflare/types` binding types.
- `src/lib/raurus.ts` exports `raurus = createRaurus({ content: d1Repository(env.DB), authDatabase: env.DB, storage: r2BucketStorage({ bucket: env.UPLOADS, signingSecret }), baseURL: (request) => new URL(request.url).origin, ... })`. The request-derived origin supports previews, `workers.dev`, and custom domains; development console reset emails are enabled unless `NODE_ENV=production`.
- All three route files (`src/routes/[_]raurus/api/$.ts`, `[_]raurus/route.ts`, `[_]raurus/$.ts`) forward to `raurus.fetch(request)`: `createRaurus` dispatches `/_raurus/api` to the content API (signed same-origin image uploads handled by `r2BucketStorage`, docs gated to the owner) and `/_raurus` to the admin surface. `[_]` escapes the leading underscore required by TanStack Router.
- First run: open `/_raurus`; setup token from `RAURUS_SETUP_TOKEN` (or console). Password recovery uses `sendResetPassword` and revokes sessions on reset. Defaults live in code; edits are stored overrides; Publish promotes saved overrides and is disabled with “Nothing to publish yet” when no stored draft changes exist; `Log out` in the Drawer menu ends the owner session.
- Root-level 404s render the root route's `notFoundComponent` (inside `RaurusStartProvider`, so the shared shell still applies).
- Scripts: `pnpm dev` (`cf dev --port 3000`), `pnpm build` (`cf build`), `pnpm preview` (`vp preview`), `pnpm deploy` (`cf deploy`).

## Verification

- Copy `.env.example` to `.env`, then run `pnpm --filter tstart-cf-example dev` for local `workerd` development. `cf build` validates Worker output; `cf deploy --dry-run --secrets-file .env` validates deployment configuration.
