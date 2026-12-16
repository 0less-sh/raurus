# @raurus/react

React 19 components derived from the `raurus` primitive in `@raurus/core-ui`. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Layout

- `src/index.ts` — client entry; exports `RaurusProvider`, `RaurusEditable`, `RaurusIdTooltip`, `RaurusDrawer`, `useRaurus`, and core-ui types.
- `src/components/provider.tsx` — `RaurusProvider` creates the primitive with `usePrimitive`, renders the root `usePart`, exposes state/api through `useRaurus`, forwards `onPlaceholderChange`/`resolveImage`, and mounts one `RaurusIdTooltip` and `RaurusDrawer`.
- `src/components/editable.tsx` — `RaurusEditable` binds the `editable` slot to its first native element child (preserving its tag) and falls back to a `div`.
- `src/components/id-tooltip.tsx` — `RaurusIdTooltip` binds the `id-tooltip` slot.
- `src/components/drawer.tsx` — `RaurusDrawer` binds the `drawer` slot.
- `src/components/*.stories.tsx` — Storybook stories for the React components and browser tests in `raurus.test.tsx`.
- `style.css` — forwards `@raurus/core-ui/style.css` through the `@raurus/react/style.css` export.

## Standards

- Derive components from `raurus` exported by `@raurus/core-ui` with `@ui-sdk/react/primitive` (`usePrimitive`, `usePart`); do not reimplement editing behavior or duplicate core-ui elements.
- Components use hooks, so entry modules keep `"use client"` for React Server Components.
- `id` on `RaurusEditable` maps to the placeholder id when `placeholderId` is omitted. The first native element child receives the slot attributes; other children render beside it.
- Storybook 11 uses `@storybook/react-vite` with `@tailwindcss/vite`; preview wraps stories in `RaurusProvider` and loads `@raurus/core-ui/style.css`; toolbar defaults use `initialGlobals`.
- TypeScript 7 runs `tsc` via `@typescript/native`; `typescript` aliases `@typescript/typescript6` so Storybook keeps its compiler API.
- Build config is the `pack` block in `vite.config.ts`: entry `src/index.ts`, declarations, and React/UI SDK/core-ui kept external. TypeScript paths resolve `@raurus/core-ui` to its source for typechecking; test and Storybook scripts build `@raurus/core-ui` first because Vite resolves its `dist/` exports.

## Testing

- `pnpm --filter @raurus/react test` builds `@raurus/core-ui`, then runs unit and Storybook projects; `vp test run --project unit` and `--project storybook` narrow them.
- `pnpm --filter @raurus/react typecheck` checks types; root `pnpm check` covers formatting, lint, and types.
