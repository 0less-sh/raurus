# @raurus/core-ui

Internal framework-agnostic Web Component source package built on UI SDK, consumed by other workspace packages. Not published; no build step is required. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Layout

- `src/index.ts` — browser entry; imports styles and exports elements, `raurus`, and types.
- `src/raurus/` — primitive definition, state/API, and slots (`root`, `editable`, `id-tooltip`).
- `src/elements/` — `createParts` custom elements and colocated Storybook stories.
- `src/placeholders/` — placeholder content types.
- `src/styles/index.css` — Tailwind v4 entry and built-in `data-raurus-*` styles.
- `src/css.d.ts` — CSS import declaration.
- `src/raurus/raurus.test.ts` — browser tests for element behavior and API.
- `package.json` exports source entries (`.` plus `./placeholders`, `./raurus`, and `./style.css`); there is no `dist/` contract.

## Behavior

- `<raurus-provider>` owns edit state and the placeholder store. `enable-edit` controls edit mode and removal turns it off; without it `setEditMode()` toggles. Live properties: `editMode`, `selectedId`, `editingId`; API: `get*`, `select`, `deselect`, `startEditing`, `stopEditing`, `getById`, `upsertPlaceholder`, `registerPlaceholder`. Events: `editmodechange`, `selectedchange`, `editingchange` (non-bubbling).
- `<raurus-editable id|placeholder-id>` binds its first element child (preserving native tag) and wrappers use `display: contents`. `id` comes through slot context; explicit `placeholder-id` wins. It sets `data-raurus-id`, `data-raurus-edit-mode`, `data-raurus-selected`, `data-raurus-editing`, and `contenteditable`. First click selects; second click edits (`plain-text` uses `plaintext-only`); blur stops editing; outside press deselects; links prevent default in edit mode; initial `innerHTML` registers in the store if the id is absent.
- `<raurus-id-tooltip>` is auto-appended once per provider and shows the hovered, selected, or edited placeholder id in edit mode using UI SDK `position`.
- Placeholder IDs are page-local. Placeholder store is an in-memory `Map` seeded from `initialPlaceholders`; no persistence.
- Keep `@layer ui-sdk, theme, components, utilities;` first in `src/styles/index.css`. Tailwind utilities use the `raurus:` prefix and `@source "../"` scans `src/`.

## Standards

- Read `node_modules/@ui-sdk/web/docs/llms.txt` before changing UI SDK primitives or parts. Import public `@ui-sdk/core` and `@ui-sdk/web` entries only, never `@ui-sdk/core/internal/*`.
- Use relative imports, kebab-case filenames, and arrow functions so other workspace packages can consume the source without alias setup. Keep source, types, and stories framework-agnostic Web Components.
- Storybook 11 uses `@storybook/web-components-vite` with `lit`; preview wraps stories in `<raurus-provider>`; toolbar defaults use `initialGlobals`.
- TypeScript 7 runs `tsc` via `@typescript/native`; `typescript` aliases `@typescript/typescript6` so Storybook keeps its compiler API.
- `private: true` marks the package internal; Changesets ignores private packages and `@raurus/react` bundles the primitive source and styles it imports.

## Testing

- `vp test run` runs unit and Storybook projects; `vp test run --project unit` and `--project storybook` narrow them.
- `pnpm --filter @raurus/core-ui typecheck` checks types; root `pnpm check` covers formatting, lint, and types.
