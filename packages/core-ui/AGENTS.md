# @raurus/core-ui

Framework-agnostic Web Components package built on UI SDK. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Layout

- `src/index.ts` — browser entry; imports styles and exports elements, `raurus`, and types.
- `src/raurus/` — primitive definition, state/API, and slots (`root`, `editable`, `id-tooltip`, `drawer`).
- `src/elements/` — `createParts` custom elements and colocated Storybook stories.
- `src/placeholders/` — placeholder content types and DOM read/apply helpers.
- `src/styles/index.css` — Tailwind v4 entry and built-in `data-raurus-*` styles.
- `src/css.d.ts` — CSS import declaration.
- `src/raurus/raurus.test.ts` — browser tests for element behavior, launcher, Drawer save/close/dashboard controls, and API.

## Behavior

- `<raurus-provider>` owns edit state and the placeholder store. `enable-edit` controls edit mode and removal turns it off; without it `setEditMode()` toggles. Revoking `can-edit` from true to false (session logout detected on focus) also exits Edit mode, clears selection/editing/hover, and hides the Drawer. Owner sessions pass `can-edit` (default false) to render the `raurus-launcher` slot bottom-right while Edit mode is off; clicking it enters Edit mode and reveals the Drawer, along with `dashboard-url` (default `/_raurus`), `save-status` (includes `"published"`), `on-save` (a function-valued option invoked by Drawer save/exit, not a callback event), and `on-publish` (invoked by the Drawer Publish action). Live properties: `editMode`, `selectedId`, `editingId`; API: `get*`, `getCanEdit`, `getDashboardUrl`, `getSaveStatus`, `canSave`, `requestSave`, `exitEditMode`, `select`, `deselect`, `startEditing`, `stopEditing`, `getById`, `upsertPlaceholder`, `registerPlaceholder`, `subscribePlaceholders`, `resolveImage`. Initial Editable-field DOM capture reports reason `"capture"` so save wiring can ignore it. Events: `editmodechange`, `selectedchange`, `editingchange`, `placeholderchange` (non-bubbling). `resolveImage` defaults to local data URLs; production integrations supply the upload flow.
- `<raurus-editable id|placeholder-id>` binds its first element child (preserving native tag) and wrappers use `display: contents`. `id` comes through slot context; explicit `placeholder-id` wins. It sets `data-raurus-id`, `data-raurus-edit-mode`, `data-raurus-selected`, `data-raurus-editing`, and `contenteditable`. First click selects; second click edits (`plain-text` uses `plaintext-only`); blur stops editing; outside press deselects; links prevent default in edit mode. Binding captures missing placeholder data by target type (`img` → image, `a` → link, otherwise text) and hydrates existing data; `input` events mirror DOM edits back to the store.
- `<raurus-id-tooltip>` is auto-appended once per provider and shows the hovered, selected, or edited placeholder id in edit mode using UI SDK `position`.
- `<raurus-drawer>` is auto-appended once per provider and shown only in edit mode. It renders a compact form from the selected placeholder's `Data` type: rich text editor for text, file import, preview, and a no-confirmation `Remove image` button for images, text/link inputs for links. Drawer edits and editable DOM input events both upsert placeholder data and mirror to the other side. It defaults to `data-raurus-mode="bottom"` (stuck to the bottom center of the viewport) unless `localStorage["raurus.drawer.mode"]` stores `current`; the header switch (`data-raurus-drawer-stick-toggle`, `role="switch"`) toggles `bottom` vs `current` and persists the mode across edit sessions, where `current` sets `data-raurus-side="top|right|bottom|left"` opposite the selected element's nearest viewport edge. Dragging the handle (`data-raurus-drawer-handle`) switches to `current` mode and stores a clamped inline position; re-enabling stick-to-bottom clears drag state. The header starts with the exit button (`data-raurus-drawer-close`) that flushes `onSave` and exits Edit mode, and links to the dashboard (`data-raurus-drawer-dashboard`, new tab) as a logo icon with an aria-label. The footer wires `Save changes` to `onSave`, shows `saveStatus`/local save failures (`data-raurus-save-status`), and hides itself when neither save action nor status is available. Presses inside the drawer do not deselect.
- Placeholder IDs are page-local. Placeholder store is an in-memory `Map` seeded from `initialPlaceholders`; no persistence. `replacePlaceholders` swaps draft/page data and recaptures editable DOM defaults for ids missing from the replacement map so authored-first placeholders stay editable.
- Keep `@layer ui-sdk, theme, base, components, utilities;` first in `src/styles/index.css` so consumer Tailwind preflight stays below Raurus styles. Write Raurus component styles with prefixed Tailwind utilities via `@apply`; Tailwind utilities use the `raurus:` prefix and `@source "../"` scans `src/`. Dark styles live in the trailing `@layer components` block scoped under `.dark` (examples set `<html className="dark">` by default), overriding light base colors for the drawer, launcher, inputs, toolbar, and empty states.

## Standards

- Read `node_modules/@ui-sdk/web/docs/llms.txt` before changing UI SDK primitives or parts. Import public `@ui-sdk/core` and `@ui-sdk/web` entries only, never `@ui-sdk/core/internal/*`.
- Use the `@/` alias, kebab-case filenames, and arrow functions. Keep source, types, and stories framework-agnostic Web Components.
- Storybook 11 uses `@storybook/web-components-vite` with `lit`; preview wraps stories in `<raurus-provider>`; toolbar defaults use `initialGlobals`.
- TypeScript 7 runs `tsc` via `@typescript/native`; `typescript` aliases `@typescript/typescript6` so Storybook keeps its compiler API.
- Build config is the `pack` block in `vite.config.ts`: entry `src/index.ts`, declarations, CSS via PostCSS, `@ui-sdk/*` as `neverBundle`, and the `@bosh-code` Tailwind/inject-css plugins. `postcss-import` is required by the PostCSS transformer; `@tsdown/css` is bundled by Vite+.
- Releases use Changesets at the repo root; `prepublishOnly` runs `vp run build` so `vp pm publish` ships `dist/`.

## Testing

- `vp run test` runs unit and Storybook projects; `vp test run --project unit` and `--project storybook` narrow them. Update Drawer/launcher/save tests whenever slot headers, `present` rules, or save semantics change.
- `pnpm --filter @raurus/core-ui typecheck` checks types; root `pnpm check` covers formatting, lint, and types.
