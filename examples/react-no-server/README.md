# React without Server Example

A Vite+ React 19 app that uses `@raurus/react` components with `useRaurusLocal`/`RaurusLocalProvider` from `@raurus/local-react` and Local editing persistence from `@raurus/local`, with no Raurus server. Local content (Draft and Published page values) and Local assets (imported images) are stored per Page path in browser IndexedDB, so the full edit → autosave Draft → Publish flow works in one browser without a backend.

No authentication is configured, so `canEdit` is enabled for every visitor as a demo shortcut. Local content is per browser and origin, and browser storage can be cleared or evicted; this is local authoring/preview, not a replacement for the server-backed Owner/Draft/Published page model. The local Provider configuration hides the Drawer's server-only Dashboard and logout controls and supplies local Drawer hint copy; **Clear local content** deletes the Page's Local content and Local assets.

## Setup

```sh
pnpm --filter react-no-server-example dev
```

Open `http://localhost:3004/`.

## What it shows

- `src/App.tsx` uses `useRaurusLocal()` from `@raurus/local-react` to get `providerProps`, `providerKey`, and `clear()`, then renders `RaurusProvider` from `@raurus/react` with `key={local.providerKey}` and `RaurusEditableText`, `RaurusEditableImage`, and `RaurusEditableLink` components. No Draft, Publish, storage, or Local asset handling code lives in the example.
- `useRaurusLocal` loads the stored Published page through IndexedDB via `@raurus/local`, resolves Local assets to cached object URLs, wires debounced Draft autosave, Publish/no-op, validation, image blobs, admin-control hiding, and Drawer hint copy, and cleans up on unmount (`src/main.tsx` runs under React `StrictMode`). `providerKey` remounts the Provider after `clear()` so authored React children are restored.
- For apps that do not need `clear()` or session state, `RaurusLocalProvider` from `@raurus/local-react` wraps `RaurusProvider` with the same local editing setup:

    ```tsx
    import { RaurusLocalProvider } from "@raurus/local-react";
    import { RaurusEditableText } from "@raurus/react";

    export const Page = () => (
        <RaurusLocalProvider>
            <RaurusEditableText as="h1" id="hero-title">
                Edit this page
            </RaurusEditableText>
        </RaurusLocalProvider>
    );
    ```

- `@raurus/react/style.css` plus a small React CSS theme; no Tailwind build step and no server runtime.

## Scripts

- `pnpm dev` — Vite+ dev server on port 3004
- `pnpm build` — production build in `dist/`
- `pnpm preview` — preview the production build
- `pnpm test` — Playwright + Vitest Node E2E suite
- `pnpm typecheck` — TypeScript check
