# @raurus/react

React 19 components derived from the `raurus` primitive in `@raurus/core-ui`. Shared workspace conventions in [AGENTS.md](../../AGENTS.md).

## Layout

- `src/index.ts` — client entry; exports `RaurusProvider`, `RaurusEditable`, `RaurusIdTooltip`, `RaurusLauncher`, `RaurusDrawer`, `RaurusPageProvider`, `useRaurus`, `useRaurusPage`, `normalizePathname`, snapshot/options types, and core-ui types.
- `src/components/provider.tsx` — `RaurusProvider` creates the primitive with `usePrimitive`, renders the root `usePart`, exposes state/api through `useRaurus`, forwards the core options (including `canEdit`, `dashboardUrl`, `saveStatus`, `onSave`, `onPlaceholderChange`, `resolveImage`), and auto-mounts `RaurusIdTooltip`, `RaurusLauncher`, and `RaurusDrawer` unless provided as children.
- `src/components/editable.tsx` — `RaurusEditable` binds the `editable` slot to its first native element child (preserving its tag) and falls back to a `div`. It renders `getInitialPlaceholder` via core-ui `resolvePlaceholderRender` (text HTML, image `src`, or link `href`/text) into server HTML and captures that first value once per mount so later draft replacements applied through DOM binding are not overwritten by React.
- `src/components/id-tooltip.tsx` — `RaurusIdTooltip` binds the `id-tooltip` slot.
- `src/components/drawer.tsx` — `RaurusDrawer` binds the `drawer` slot.
- `src/components/launcher.tsx` — `RaurusLauncher` binds the `launcher` slot.
- `src/components/raurus-page-provider.tsx` — `RaurusPageProvider` combines `useRaurusPage` with `RaurusProvider` for the common owner edit flow, wiring `onEditModeChange`, `onSave`, `onPublish`, and `resolveImage`. `RaurusProvider` forwards `onPublish` and calls `replacePlaceholders` when `initialPlaceholders` changes reference (page/draft switches).
- `src/hooks/use-raurus-page.ts` — `useRaurusPage` fetches page Placeholders + `{adminPath}/session`, ignores `"capture"` changes, debounces PUT saves with status/error retention, flushes on save/exit, uploads images through `POST /assets` → signed PUT → `/complete`, and surfaces 401/403 session expiry. Placeholders absent from a draft keep their authored editable defaults instead of rendering the Drawer as unavailable. Page identity comes from `usePathname()` (current pathname, trailing slashes removed, `/` at root; `src/hooks/use-pathname.ts` tracks history and popstate), so mounting `RaurusPageProvider` in a layout or root component keys pages by route path; there is no explicit `pageId` option. It also re-fetches `{adminPath}/session` on window `focus` and `visibilitychange` to visible (one in-flight request), updating `canEdit`; `RaurusProvider` receives the new flag and core-ui revokes edit mode when `canEdit` flips from true to false.
- `src/components/*.stories.tsx` — Storybook stories for the React components and browser tests in `raurus.test.tsx`.
- `style.css` — forwards `@raurus/core-ui/style.css` through the `@raurus/react/style.css` export.

## Standards

- Derive components from `raurus` exported by `@raurus/core-ui` with `@ui-sdk/react/primitive` (`usePrimitive`, `usePart`); do not reimplement editing behavior or duplicate core-ui elements.
- Components use hooks, so entry modules keep `"use client"` for React Server Components.
- `id` on `RaurusEditable` maps to the placeholder id when `placeholderId` is omitted. The first native element child receives the slot attributes; other children render beside it.
- Client-side data binding lives in `useRaurusPage`; it expects the page API at `apiPath` (default `/_raurus/api`) and admin session endpoint at `adminPath` (default `/_raurus`), and keys the page by the current pathname from `usePathname()` (or explicit `pageId` from framework adapters). Cookies are same-origin (`credentials: "same-origin"`), and direct signed upload PUTs use `credentials: "omit"`. Published reads use `GET /pages/{id}`; drafts use `GET /pages/{id}/draft` only while Edit mode is active; explicit Publish posts to `/pages/{id}/publish`.
- Owner entry uses uncontrolled Edit mode (`setEditMode`) with `canEdit` derived from the server session; do not combine the launcher with `enableEdit` for the same provider.
- Storybook 11 uses `@storybook/react-vite` with `@tailwindcss/vite`; preview wraps stories in `RaurusProvider` and loads `@raurus/core-ui/style.css`; toolbar defaults use `initialGlobals`.
- TypeScript 7 runs `tsc` via `@typescript/native`; `typescript` aliases `@typescript/typescript6` so Storybook keeps its compiler API.
- Build config is the `pack` block in `vite.config.ts`: entry `src/index.ts`, declarations, and React/UI SDK/core-ui kept external. The pack disables Rolldown's `moduleLevelDirective` check because the bundled entry preserves `"use client"`. TypeScript paths resolve `@raurus/core-ui` to its source for typechecking; test and Storybook scripts build `@raurus/core-ui` first because Vite resolves its `dist/` exports.

## Testing

- `pnpm --filter @raurus/react test` builds `@raurus/core-ui`, then runs unit and Storybook projects; `vp test run --project unit` and `--project storybook` narrow them.
- `pnpm --filter @raurus/react typecheck` checks types; root `pnpm check` covers formatting, lint, and types. Note the React tsconfig currently maps `@raurus/core-ui` to source with `es2023` libs while core-ui uses `Promise.withResolvers` (ES2024), a pre-existing typecheck mismatch.
