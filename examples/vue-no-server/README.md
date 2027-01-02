# Vue without Server Example

A Vite+ Vue 3 app that uses `@raurus/vue` components with `useRaurusBrowser`/`RaurusBrowserProvider` from `@raurus/browser-vue` and Browser editing persistence from `@raurus/browser`, with no Raurus server. Browser content (Draft and Published page values) and Browser assets (imported images) are stored per Page path in browser IndexedDB, so the full edit → autosave Draft → Publish flow works in one browser without a backend.

No authentication is configured, so `canEdit` is enabled for every visitor as a demo shortcut. Browser content is per browser and origin, and browser storage can be cleared or evicted; this is per-browser authoring/preview, not a replacement for the server-backed Owner/Draft/Published page model. The browser Provider configuration hides the Drawer's server-only Dashboard and logout controls and supplies browser Drawer hint copy; **Clear browser content** deletes the Page's Browser content and Browser assets.

## Setup

```sh
pnpm --filter vue-no-server-example dev
```

Open `http://localhost:3005/`.

## What it shows

- `src/App.vue` uses `useRaurusBrowser()` from `@raurus/browser-vue` to get `providerProps`, `providerKey`, and `clear()`, then renders `RaurusProvider` from `@raurus/vue` with `:key="browser.providerKey.value"` and `RaurusEditableText`, `RaurusEditableImage`, and `RaurusEditableLink` components. No Draft, Publish, storage, or Browser asset handling code lives in the example.
- `useRaurusBrowser` loads the stored Published page through IndexedDB via `@raurus/browser`, resolves Browser assets to cached object URLs, wires debounced Draft autosave, Publish/no-op, validation, image blobs, admin-control hiding, and Drawer hint copy, and disposes the controller with the component scope. `providerKey` remounts the Provider after `clear()` so authored Vue template children are restored.
- For apps that do not need `clear()` or session state, `RaurusBrowserProvider` from `@raurus/browser-vue` wraps `RaurusProvider` with the same browser editing setup:

    ```vue
    <script setup lang="ts">
    import { RaurusBrowserProvider } from "@raurus/browser-vue";
    import { RaurusEditableText } from "@raurus/vue";
    </script>

    <template>
        <RaurusBrowserProvider>
            <RaurusEditableText as="h1" id="hero-title">
                Edit this page
            </RaurusEditableText>
        </RaurusBrowserProvider>
    </template>
    ```

- `src/App.vue` renders the app-owned **Site theme: Dark/Light** button (`data-app-theme-toggle`; toggles `.dark` on `<html>` and persists `localStorage["app-theme"]`, independent from Raurus UI `data-raurus-theme`/`raurus.theme`), plus `@raurus/vue/style.css` with a small Vue CSS theme; no Tailwind build step and no server runtime.
- Double-clicking any editable field enters Edit mode, and Escape exits it (closing an open Drawer menu first) while edit capability stays enabled, matching the server-backed owner flow.
- A dynamic URL demo nav links between `/`, `/blog/hello-world`, and `/blog/second-post` and displays the current Page id derived from `browser.providerKey`; each concrete pathname keeps separate Browser Draft/Published IndexedDB content (Vite's dev/preview fallback serves `index.html` for nested paths).

## Scripts

- `pnpm dev` — Vite+ dev server on port 3005
- `pnpm build` — production build in `dist/`
- `pnpm preview` — preview the production build
- `pnpm test` — Playwright + Vitest Node E2E suite
- `pnpm typecheck` — TypeScript check
