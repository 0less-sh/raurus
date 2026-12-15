# @raurus/react

React 19 components derived from the `raurus` primitive in `@raurus/core-ui`. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Layout

- `src/index.ts` — client entry; imports the stylesheet and exports `RaurusProvider`, `RaurusEditable`, `RaurusIdTooltip`, `useRaurus`, and core-ui types.
- `src/components/provider.tsx` — `RaurusProvider` creates the primitive with `usePrimitive`, renders the root `usePart`, exposes state/api through `useRaurus`, and mounts one `RaurusIdTooltip`.
- `src/components/editable.tsx` — `RaurusEditable` binds the `editable` slot to its first native element child (preserving its tag) and falls back to a `div`.
- `src/components/id-tooltip.tsx` — `RaurusIdTooltip` binds the `id-tooltip` slot.
- `src/components/*.stories.tsx` — Storybook stories for the React components and browser tests in `raurus.test.tsx`.
- `src/style.css` — imports the internal `@raurus/core-ui` stylesheet; the build compiles it to `dist/style.css` and exports it as `@raurus/react/style.css`.

## Standards

- Derive components from `raurus` exported by `@raurus/core-ui/raurus` with `@ui-sdk/react/primitive` (`usePrimitive`, `usePart`); do not reimplement editing behavior or duplicate core-ui elements. `@raurus/core-ui` is an internal source package, so React imports its source subpaths rather than built entries.
- Components use hooks, so entry modules keep `"use client"` for React Server Components.
- `id` on `RaurusEditable` maps to the placeholder id when `placeholderId` is omitted. The first native element child receives the slot attributes; other children render beside it.
- Storybook 11 uses `@storybook/react-vite` with `@tailwindcss/vite`; preview wraps stories in `RaurusProvider` and loads the stylesheet through `src/index`; toolbar defaults use `initialGlobals`.
- TypeScript 7 runs `tsc` via `@typescript/native`; `typescript` aliases `@typescript/typescript6` so Storybook keeps its compiler API.
- Build config is the `pack` block in `vite.config.ts`: entry `src/index.ts`, declarations, and React/UI SDK kept external. `deps.alwaysBundle` bundles `@raurus/core-ui` source into `dist/index.js` and its declarations into `dist/index.d.ts` (with `dts.tsc.eager`), while the Tailwind/PostCSS plugins compile `src/style.css` into `dist/style.css`.

## Testing

- `pnpm --filter @raurus/react test` runs unit and Storybook projects; `vp test run --project unit` and `--project storybook` narrow them.
- `pnpm --filter @raurus/react typecheck` checks types; root `pnpm check` covers formatting, lint, and types.
