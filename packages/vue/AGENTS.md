# @raurus/vue

Vue 3 components derived from the `raurus` primitive in `@raurus/core`. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md); the Raurus UI theme contract lives in [ADR-0011](../../docs/adr/0011-separate-raurus-ui-theme.md).

## Layout

- `src/index.ts` — entry exporting `RaurusProvider`, `RaurusEditable`, `RaurusEditableText`, `RaurusEditableLink`, `RaurusEditableImage`, `RaurusIdTooltip`, `RaurusLauncher`, `RaurusDrawer`, `RaurusPageProvider`, `useRaurus`, `useRaurusPage`, `usePathname`, `normalizePathname`, page snapshot/options/result/provider types, core types, and re-exported `@raurus/core/page-paths` policies and Raurus UI theme helpers/constants.
- `src/context.ts` — Vue injection keys (`RaurusContextKey`, `RaurusPlaceholderRegistryKey`) and re-exported core `RaurusContextValue`/`RaurusPlaceholderRegistry` types.
- `src/components/provider.ts` — `RaurusProvider` creates the primitive with `usePrimitive(raurus, () => options)`, renders the root `usePart`, provides core `createRaurusContextValue` and `createRaurusPlaceholderRegistry`, forwards core Provider options through `toRaurusOptions`, and auto-mounts the tooltip, launcher, and Drawer unless supplied in the default slot.
- `src/components/raurus-page-provider.ts` — `RaurusPageProvider` combines `useRaurusPage` with `RaurusProvider` for the common owner edit flow, rendering `fallback` while loading and a default/custom error fallback on failure; wires `canEdit`, `dashboardUrl`, `saveStatus`, `publishable` (`hasUnpublishedDraft && !isDirty`), Draft flags, edit/save/publish/placeholder/selected callbacks, and `resolveImage`.
- `src/components/overlays/` — `RaurusDrawer`, `RaurusLauncher`, and `RaurusIdTooltip` part wrappers.
- `src/components/editable/editable-shared.ts` / `types.ts` — shared Placeholder id precedence (`placeholderId` > `id` > target child `id`), missing-id development warning, registry registration, initial-placeholder capture with reset on id changes, initial render attribute/text handling, and `RaurusEditablePart` (`usePart` for the `editable` slot).
- `src/components/editable/editable.ts` — `RaurusEditable` binds the first native element VNode child, preserves its tag, applies authored/initial content, and renders remaining children alongside the editable.
- `src/components/editable/editable-text.ts` / `editable-link.ts` / `editable-image.ts` — categorized editable components built on `useRaurusEditableRender`.
- `src/components/editable/children.ts` — boundary whitespace normalization so Vue template whitespace does not pollute captured text.
- `src/hooks/use-pathname.ts` — Vue `shallowRef` binding over `@raurus/core/pathname` (`subscribePathname`/`getBrowserPathname`) with scope-disposal cleanup and optional SSR server pathname.
- `src/hooks/use-raurus-page.ts` — `useRaurusPage` wraps `@raurus/client` `createPageClient` + `createHttpPageStore` + `resolvePageTarget` in Vue `shallowRef` state, recreating and disposing the client when Page id/options change; supports `pagePaths`/`locale`, explicit `pageId`, SSR `initialSnapshot`, `fetcher`/paths/debounce, and `registerFlush`/`blocker`. Do not duplicate Page client load/save/publish/session logic in Vue.
- `src/components/*.stories.ts`, `src/components/editable/*.stories.ts` — Storybook stories covering Provider, Editable, EditableText, EditableLink, and EditableImage; `src/components/raurus.test.ts`, `src/hooks/use-raurus-page.test.ts`, and the storybook project exercise them.
- `.storybook/` — Vue 3 Storybook (`@storybook/vue3-vite`) with the Provider decorator and Edit Mode toolbar.
- `style.css` — forwards `@raurus/core/style.css`.

## Standards

- Derive components from `raurus` in `@raurus/core` with `@ui-sdk/vue/primitive` (`usePrimitive`, `usePart`); do not reimplement editing behavior or duplicate core elements.
- Vue components use `defineComponent` render functions with typed props and `inheritAttrs: false`, matching the `@ui-sdk/vue` custom-part pattern. Runtime props use `default: undefined` on Boolean options so omitted flags remain uncontrolled, and callback/object options use `type: null` to avoid `PropType` assertions.
- `id` on editables maps to the Placeholder id when `placeholderId` is omitted; empty strings are treated as omitted, missing explicit ids warn in development (suppressed in production) and use a `useId` fallback, and duplicate ids on a Page warn.
- Keep this package free of Browser editing dependencies/state. Browser editing bindings live in the separate `@raurus/browser-vue` package per [ADR-0009](../../docs/adr/0009-separate-browser-framework-adapters.md).
- Build config is the `pack` block in `vite.config.ts`: entry `src/index.ts`, declarations, and Vue/UI SDK/core/client kept external; TypeScript paths resolve `@raurus/client`, `@raurus/core`, and its `page-paths`/`pathname` subpaths to source.
- Storybook uses `@storybook/vue3-vite`; `typescript` aliases the named `catalog:typescript6` entry so Storybook keeps its TypeScript 6 compiler API, while `vue-tsc` checks the package.

## Testing

- `pnpm --filter @raurus/vue test` builds `@raurus/core` and `@raurus/client`, then runs Chromium unit and Storybook projects; `vp test run --project unit` and `--project storybook` narrow them.
- `pnpm --filter @raurus/vue typecheck` builds `@raurus/core` and `@raurus/client`, then runs `vue-tsc --noEmit`.
- `pnpm --filter @raurus/vue build` runs `vp pack`.
