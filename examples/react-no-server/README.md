# React without Server Example

A Vite React app that uses `@raurus/react` components with browser-local Draft and Published persistence from `@raurus/local`, with no Raurus server. Content and imported images are stored per page path in browser IndexedDB, so the full edit → autosave draft → Publish flow works in one browser without a backend.

No authentication is configured, so `canEdit` is enabled for every visitor as a demo shortcut. Local content is per browser and origin, and browser storage can be cleared or evicted; this is local authoring/preview, not a replacement for the server-backed Owner/Draft/Published model. The local Provider configuration hides the Drawer's server-only Dashboard and logout controls and supplies browser-local Drawer hint copy; **Clear local content** deletes the Page's local Draft, Published content, and stored images.

## Setup

```sh
pnpm --filter react-no-server-example dev
```

Open `http://localhost:3004/`.

## What it shows

- `src/App.tsx` uses `useRaurusLocal()` to get `providerProps`, `providerKey`, and `clear()`, then renders `RaurusProvider` with `key={local.providerKey}` and `RaurusEditableText`, `RaurusEditableImage`, and `RaurusEditableLink` components. No Draft, Publish, storage, or image handling code lives in the example.
- `useRaurusLocal` loads the stored Published page through IndexedDB via `@raurus/local`, resolves Local assets to cached object URLs, wires debounced Draft autosave, Publish/no-op, validation, image blobs, admin-control hiding, and Drawer hint copy, and cleans up on unmount (`src/main.tsx` runs under React `StrictMode`). `providerKey` remounts the Provider after `clear()` so authored React children are restored.
- For apps that do not need `clear()` or session state, `RaurusLocalProvider` wraps `RaurusProvider` with the same local editing setup:

    ```tsx
    import { RaurusEditableText, RaurusLocalProvider } from "@raurus/react";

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
- `pnpm typecheck` — TypeScript check
