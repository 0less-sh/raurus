# Plain HTML without Server Example

`plain-html-no-server` is a vanilla TypeScript + HTML example using `@raurus/core-ui` with `@raurus/local` for Local editing Draft/Published page persistence in IndexedDB. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `index.html` contains the authored placeholder markup; `src/main.ts` imports `@raurus/core-ui`, its stylesheet, and `@raurus/local`, then calls `connectLocalRaurus({ provider: "#page-provider", onError })` and wires **Clear local content** to `session.clear()`. Keep persistence, Local asset blobs, validation, Drawer admin-control hiding, and local Drawer copy in `@raurus/local`, not in this example.
- The `<raurus-provider>` starts with `data-local-loading` and CSS hides it (`visibility: hidden`) until `connectLocalRaurus` resolves (the promise `.finally` clears the attribute, and the outer error handler also clears it) so authored defaults never flash before stored Local content is applied. Keep this loading gate when editing the example.
- `@raurus/local` defaults to `canEdit: true` because there is no auth boundary here; that all-visitors demo shortcut must not be copied to a production site without deciding who may edit. Local content is per browser/origin and IndexedDB can be cleared or evicted, so docs must not imply durable authoring storage.
- `src/style.css` is only the example theme (it does not hide Drawer controls). The Drawer's Dashboard/logout entries are hidden by core-ui's `hasAdminSurface: false` option applied by `@raurus/local`.
- Scripts: `pnpm dev` (`vp dev --port 3002`), `pnpm build`, `pnpm preview`, `pnpm test`, `pnpm typecheck`.

## Verification

- Build with `pnpm --filter plain-html-no-server-example build`, typecheck with `pnpm --filter plain-html-no-server-example typecheck`, and run the Playwright + Vitest Node E2E suite with `pnpm --filter plain-html-no-server-example test`.
- `e2e/local-editing.test.ts` starts an ephemeral `vp dev` server per suite, creates a fresh Playwright context per test, and covers authored HTML/loading gate, Draft privacy, reload persistence, Publish, Clear local content confirmation, IndexedDB image uploads, and unsupported MIME rejection using `@raurus/e2e` fixtures.
