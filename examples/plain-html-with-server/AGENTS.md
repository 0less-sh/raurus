# Plain HTML with Server Example

`plain-html-with-server` is a vanilla TypeScript + HTML example using `@raurus/core-ui` with a small Node server that mounts `@raurus/server`, local SQLite content/auth storage, and local image upload storage. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `server.mjs` is the Node entry: it converts `IncomingMessage` to a Web `Request`, calls `raurus.fetch` for every pathname equal to or under `/_raurus`, and writes `Response` status, headers, and `set-cookie` values back to `ServerResponse`. In development it dynamically imports `vite` and runs middleware mode attached to the same HTTP server; `--production` (or `NODE_ENV=production`) serves built files from `dist/` with path traversal protection.
- `server/raurus.mjs` validates `.env` values with `@t3-oss/env-core` and ArkType and exports `createRaurus` using `createLocalRepository` and `createLocalStorage`. The development console reset sender runs unless production mode is active.
- `index.html` holds authored `<raurus-provider>` markup. `src/main.ts` waits for the provider API, configures value properties (`onSave`, `onPublish`, `resolveImage`), listens for `placeholderchange`/`editmodechange`/`selectedchange` DOM events, loads published content plus `GET /_raurus/session`, loads Draft status/content for owners, debounces placeholder PUT saves, flushes on exit and `beforeunload`, reloads published content when leaving Edit mode, publishes with strict response validation, and refreshes the session on focus/visibility. Callback options in Web Components are DOM events; value options are element properties.
- `src/api.ts` contains the vanilla HTTP client for the content/admin endpoints and signed image uploads; `src/data.ts` contains shared response guards, placeholder equality, page id normalization, and timing constants. Keep its wire behavior aligned with `packages/react/src/hooks/use-raurus-page.ts` when changing the server contract.
- `publishable` is a boolean option on the provider; use the `publishable="false"` attribute (not the property) when disabling because the primitive default is true. Ignore `"capture"` placeholder changes for dirty tracking. On auth expiry, revoke `canEdit` and restore the published view.
- Scripts: `pnpm dev` (`node --env-file-if-exists=.env server.mjs`; Vite middleware handles client HMR and the Node process is restarted manually after server edits), `pnpm build`, `pnpm start` (`--production`), `pnpm typecheck`. Local state persists under `.data/` and `.env` is gitignored with `.env.example` checked in.

## Verification

- Run `pnpm --filter plain-html-with-server-example typecheck` and `pnpm --filter plain-html-with-server-example build`.
- Start `pnpm --filter plain-html-with-server-example dev` (port 3003): `/` renders published content for anonymous visitors, `/_raurus` serves the admin surface, and owner setup/login enables Edit page.
- For production, `pnpm build` then `pnpm start`; verify `/` and `/_raurus/api/pages/%2F` respond from the Node server.
