# Package Agent Guide

## Package Context

`@raurus/core-ui` is the framework-agnostic visual editing library for Raurus. It provides editable HTML elements as Web Components, built on `@ui-sdk/core` behaviors and rendered with `@ui-sdk/web`. It has no React dependency and ships one browser entry plus a bundled stylesheet. This package uses Tailwind CSS v4 for styling and bundles CSS via Vite+ pack (tsdown) plugins. It is currently the only package in the workspace.

This file extends the root [AGENTS.md](../AGENTS.md).

## Architecture

```
src/
├── index.ts                     # Browser entry — imports styles, exports public API
├── css.d.ts                     # CSS module declarations
├── elements/
│   ├── index.ts                 # createParts registration for raurus-provider, raurus-editable, raurus-id-tooltip
│   ├── editable.stories.ts      # Storybook stories for editable fields
│   └── provider.stories.ts      # Storybook stories for provider behavior
├── placeholders/
│   ├── index.ts                 # Barrel for placeholder types
│   └── types.ts                 # Data, TextContent, ImageContent, LinkContent types
├── raurus/
│   ├── index.ts                 # UI SDK primitive definition (options, state, API, slots)
│   ├── types.ts                 # Options, change reasons, state, API, and editable props
│   ├── api.ts                   # Primitive API: selection, editing, placeholders, hover
│   ├── raurus.test.ts           # Browser tests for element behavior and API
│   └── slots/
│       ├── index.ts             # Groups root, editable, and id-tooltip slots
│       ├── root.ts              # Provider slot: outside mousedown handling
│       ├── editable.ts          # Editable slot: attrs, events, focus management
│       └── id-tooltip.ts        # IdTooltip slot: presence, text, positioning
└── styles/
    └── index.css                # Tailwind v4 entry — prefixed utilities + raurus base component styles
```

## Key Concepts

- **UI SDK primitive** — `raurus` in `src/raurus/index.ts` is defined with `definePrimitive` from `@ui-sdk/core`. It owns all editing state (`editMode`, `selected`, `editing`, `hoveredId`) and the placeholder store, and uses UI SDK behaviors such as `createSelection`, `createChange`, and `position`. `createParts` from `@ui-sdk/web` registers the custom elements in `src/elements/index.ts`.
- **Web Components** — `<raurus-provider>` is the root owner element; editable fields are `<raurus-editable id="…">` elements wrapping a real HTML element. The field binds to its first element child, so the native tag (`h1`, `div`, `p`, `a`, …) keeps its semantics and styling. Provider and editable wrappers use `display: contents`.
- **Placeholder ID** — `id` on `<raurus-editable>` (or the `placeholder-id` attribute) is the placeholder ID and becomes `data-raurus-id` on the bound element. IDs are page-local. The explicit `placeholder-id` attribute wins; `id` is read from the element through the slot `context` because UI SDK reserves the part `id` prop for generated element identities.
- **State and events** — Provider state is read through the element's `api` (`getEditMode`, `getSelectedId`, `getEditingId`, `getById`, …) and live properties (`editMode`, `selectedId`, `editingId`). Changes emit `editmodechange`, `selectedchange`, and `editingchange` events (non-bubbling). The provider's `enable-edit` attribute controls edit mode; when absent, `setEditMode()` can toggle it.
- **Editable field behavior** — A click selects; a second click enters editing (`contenteditable="true"`, or `"plaintext-only"` with `plain-text`). Blur saves the stop of editing; pressing outside deselects and stops editing. Links call `preventDefault()` in edit mode so selection does not navigate. Each field registers its initial `innerHTML` in the placeholder store on connect if the ID is not already present.
- **Placeholder store** — `upsertPlaceholder(id, data)` and `getById(id)` use the Map passed through the `initialPlaceholders` property (or a new Map). Placeholder state is not persisted.
- **IdTooltip** — A single auto-appended `<raurus-id-tooltip>` part inside each provider shows the hovered, selected, or edited placeholder ID in edit mode. It is positioned with UI SDK's `position` behavior.
- **Styling** — Built-in visual states are CSS rules in `src/styles/index.css` targeting `data-raurus-*` attributes; consumer classes on the inner native element still use prefixed Tailwind utilities (`raurus:*`) or their own app styles.

## Package Standards

- Use `@/` path alias for internal imports (configured in tsconfig paths)
- No React imports or dependencies — package source, types, and stories are framework-agnostic Web Components
- Use arrow functions for local helpers and functions; keep filenames kebab-case
- Use UI SDK entries from `@ui-sdk/core` and `@ui-sdk/web`; do not import `@ui-sdk/core/internal/*`
- Read `node_modules/@ui-sdk/web/docs/llms.txt` before changing UI SDK primitives or parts
- Editable elements carry `data-raurus-id`, `data-raurus-edit-mode`, `data-raurus-selected`, and `data-raurus-editing` attributes for CSS targeting and DOM queries
- Tailwind utilities in `src/styles/index.css` use the `raurus:` prefix; `@source "../"` scans `src/` so story and test classes are included
- Keep `@layer ui-sdk, theme, components, utilities;` first in `src/styles/index.css` so UI SDK's runtime layer stays lowest priority
- Types come from `@tsconfig/strictest`; package-specific compiler options stay local in `tsconfig.json`
- Storybook 11 uses `@storybook/web-components-vite` with `lit` templates, not React; toolbars configure their default values through `initialGlobals` in `.storybook/preview.ts`
- Tests import Vitest APIs from `vite-plus/test` and run in Chromium through `@vitest/browser-playwright`

## Workflow

- Read the root `AGENTS.md` before planning or implementing changes
- Build with `pnpm --filter @raurus/core-ui build` (Vite+ pack with tailwind + inject-css plugins)
- Run unit browser tests with `pnpm --filter @raurus/core-ui exec vp test run --project unit`
- Run tests with `pnpm --filter @raurus/core-ui test` (includes Storybook stories when present)
- Type-check with `pnpm --filter @raurus/core-ui typecheck`
- Lint/format rules are the root Ultracite presets; run `pnpm check` at the root instead of adding package-local rule config

## Package Notes

- Build uses `vp pack` with a `tsdown.config.ts` defining one entry (`src/index.ts`), exports mode, and PostCSS CSS transformer
- `@ui-sdk/core` and `@ui-sdk/web` are runtime dependencies configured as `neverBundle` in tsdown config so consumers share one UI SDK core copy
- The `@bosh-code/tsdown-plugin-tailwindcss` and `@bosh-code/tsdown-plugin-inject-css` plugins handle Tailwind v4 compilation and CSS handling in the build output
- Storybook is configured with `@storybook/addon-vitest` for running stories as Vitest tests (`pnpm --filter @raurus/core-ui exec vp test --project storybook run`)
- The Storybook preview wraps all stories in `<raurus-provider>` and imports the package entry
- The example Next.js app imports `@raurus/core-ui` from a client wrapper and uses `<raurus-provider>` / `<raurus-editable>` in markup
