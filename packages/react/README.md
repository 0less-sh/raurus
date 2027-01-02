# @raurus/react

React 19 components and hooks for Raurus visual editing built on `@raurus/core`. The package exposes controlled and server-backed providers, editable components, the Drawer/Launcher/IdTooltip components, Page path helpers, and Raurus UI theme helpers.

## Install

```sh
pnpm add @raurus/react react react-dom @ui-sdk/core
```

`react`, `react-dom`, and `@ui-sdk/core` are peer dependencies.

## Usage

Import the components, provider, and stylesheet:

```tsx
import "@raurus/react/style.css";
import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
    RaurusProvider,
} from "@raurus/react";

export const Page = () => (
    <RaurusProvider canEdit>
        <RaurusEditableText as="h1" id="hero-title">
            Edit this page
        </RaurusEditableText>
        <RaurusEditableImage alt="Cover" id="hero-image" src="/cover.jpg" />
        <RaurusEditableLink href="/docs" id="hero-link">
            Read the docs
        </RaurusEditableLink>
    </RaurusProvider>
);
```

`RaurusProvider` owns edit mode, selection, editing, and the Placeholder store. Give each editable a stable explicit `id` or `placeholderId`. `@raurus/react/style.css` forwards `@raurus/core/style.css`, so apps using this package do not need to import the core stylesheet directly.

`RaurusEditableText` supports `as` for paragraphs, spans, blockquotes, and headings; `RaurusEditableLink` renders an anchor Placeholder; and `RaurusEditableImage` renders an image Placeholder with `src` and `alt`. `RaurusEditable` wraps an existing native target element when you need custom markup.

### Server-backed pages

`RaurusPageProvider` and `useRaurusPage` load published content, fetch Draft content on entering Edit mode, autosave edits to `{apiPath}` (default `/_raurus/api`), track session capability from `{adminPath}/session` (default `/_raurus`), upload images, and publish to `{apiPath}/pages/{pageId}/publish`:

```tsx
import { RaurusPageProvider } from "@raurus/react";

export const Page = () => (
    <RaurusPageProvider pagePaths={pagePaths} locale={locale}>
        {/* page content */}
    </RaurusPageProvider>
);
```

Mount `RaurusPageProvider` in a root layout to key pages by the current pathname. It accepts `pagePaths` and `locale` for base paths, rewrites, and locale-qualified Page ids, and an optional `initialSnapshot` from a server loader. Framework adapters `@raurus/tstart-react` and `@raurus/vinext` wrap this provider with server snapshot loaders and re-export this package's client API.

### Browser editing

For browser-only editing with IndexedDB, use `useRaurusBrowser` and `RaurusBrowserProvider` from `@raurus/browser-react`.

### Other exports

- `RaurusIdTooltip`, `RaurusLauncher`, `RaurusDrawer`, and `RaurusEditable` components plus their prop types.
- Page path contracts and helpers re-exported from `@raurus/core/page-paths` (`RaurusPagePaths`, path-policy factories, `normalizePageId`).
- Raurus UI theme helpers, constants, and the `Theme` type re-exported from `@raurus/core`.
- User-facing constants from `@raurus/core` and `@raurus/react`.

## Scripts

- `pnpm --filter @raurus/react build` — build `dist/`.
- `pnpm --filter @raurus/react test` — build `@raurus/core`/`@raurus/client` and run unit and Storybook browser tests.
- `pnpm --filter @raurus/react typecheck` — build `@raurus/core`/`@raurus/client` and check types.
- `pnpm --filter @raurus/react storybook` — run the React Storybook locally.
