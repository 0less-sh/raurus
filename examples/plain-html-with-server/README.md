# Plain HTML with Server Example

A plain HTML page that uses `@raurus/core-ui` Web Components with a small Node server mounting the `@raurus/server` fetch handler. There is no React integration on the page; a vanilla TypeScript module wires the session, page snapshot, Draft saves, Publish, and signed image uploads over the same HTTP contract as `useRaurusPage`.

The Node server composes `createRaurus` with the local SQLite repository and local upload storage (`.data/raurus.sqlite` and `.data/uploads`), and forwards every `/_raurus` and `/_raurus/api` request to `raurus.fetch`. In development it serves the Vite client through middleware; `pnpm build` builds the static client into `dist/` and `pnpm start` serves it together with the API.

## Setup

- Copy `.env.example` to `.env` and replace `BETTER_AUTH_SECRET` for production. `.env` is loaded by Node's `--env-file-if-exists=.env` flag.
- Open `/_raurus` on first run and enter the setup token from `RAURUS_SETUP_TOKEN` (or the console line when unset) to create the owner.

## What it shows

- `server.mjs` converts Node requests/responses to the Fetch API, mounts `raurus.fetch` for `/_raurus` and `/_raurus/api`, and serves Vite middleware in development or `dist/` in production.
- `server/raurus.mjs` validates env with `@t3-oss/env-core` and ArkType, composes `createRaurus` with `createLocalRepository`/`createLocalStorage`, and uses the development reset-link console sender unless `NODE_ENV=production` or `--production` is passed.
- `src/main.ts` drives `<raurus-provider>` with `onSave`, `onPublish`, `resolveImage`, `canEdit`, and `saveStatus`; `src/api.ts` mirrors the HTTP endpoints for session checks, published/draft reads, placeholder PUT saves, Publish (with strict response validation), and the create-asset → signed PUT → complete/delete upload flow.
- Signed-in owners get the Launcher and Drawer; entering Edit mode loads Draft rows, edits debounce into sequential PUT saves with rollback-free retry on failure, closing flushes saves and reloads the Published view, and session logout on focus/visibility revokes edit capability. Anonymous visitors see only Published content.

## Scripts

- `pnpm dev` — Node server with Vite dev middleware on port 3003
- `pnpm build` — build the static client into `dist/`
- `pnpm start` — serve the built client and Raurus server in production mode on port 3003 (run `pnpm build` first)
- `pnpm typecheck` — TypeScript check
