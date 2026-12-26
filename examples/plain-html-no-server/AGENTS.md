# Plain HTML without Server Example

`plain-html-no-server` is a vanilla TypeScript + HTML example using `@raurus/core-ui` directly with browser-local Draft/Published persistence in `localStorage`. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Local Patterns

- `index.html` contains the authored placeholder markup; `src/main.ts` imports `@raurus/core-ui` and `@raurus/core-ui/style.css`, then configures the existing `<raurus-provider>` element through its properties (`onSave`, `onPublish`, `resolveImage`, `canEdit`, `saveStatus`, `hasUnpublishedDraft`, and the `publishable` attribute) and API (`replacePlaceholders`). Callback-style options are observed as `placeholderchange`, `editmodechange`, and `selectedchange` DOM events with `event.detail.value`.
- Storage is keyed by normalized pathname under `raurus.plain-html-no-server.v1:` and validates the `version`, `draft`, and `published` arrays before trusting them. Capture reason `"capture"` is ignored for saving. Edits debounce into local draft persistence; Publish copies the draft map to published and returns a boolean for the Drawer no-op state; failures keep dirty state and throw so the Drawer stays open.
- `resolveImage` reads files as data URLs and rejects files over 1 MB because content lives in `localStorage`; call out browser storage limits and per-origin scope in docs rather than implying durable authoring storage.
- The example has no admin surface, so `src/style.css` hides `[data-raurus-drawer-dashboard]` and `[data-raurus-drawer-logout-form]`. `src/main.ts` replaces the Drawer hint with local-specific copy. Do not copy the always-enabled `can-edit` demo shortcut to a production site without intentionally deciding who may edit.
- Scripts: `pnpm dev` (`vp dev --port 3002`), `pnpm build`, `pnpm preview`, `pnpm typecheck`.

## Verification

- Build with `pnpm --filter plain-html-no-server-example build` and typecheck with `pnpm --filter plain-html-no-server-example typecheck`.
- Browser smoke test: edit a placeholder, reload to confirm draft persistence and the launcher cue, Publish to confirm the published view, then clear local content.
