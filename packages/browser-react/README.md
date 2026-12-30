# @raurus/browser-react

React 19 Browser editing bindings for Raurus: `useRaurusBrowser` and `RaurusBrowserProvider`, composing `@raurus/browser` with `@raurus/react`. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Usage

Import React components and the Provider from `@raurus/react`, and Browser editing bindings from `@raurus/browser-react`:

```tsx
import { useRaurusBrowser } from "@raurus/browser-react";
import { RaurusEditableText, RaurusProvider } from "@raurus/react";

export const Page = () => {
    const browser = useRaurusBrowser();

    if (!browser.ready) {
        return null;
    }

    return (
        <RaurusProvider key={browser.providerKey} {...browser.providerProps}>
            <RaurusEditableText as="h1" id="hero-title">
                Edit this page
            </RaurusEditableText>
        </RaurusProvider>
    );
};
```

For apps that do not need `clear()`, `flush()`, or session state, `RaurusBrowserProvider` wraps the same setup and shows `fallback` while Browser content loads. Both wrap `createBrowserRaurusController` from `@raurus/browser` and accept `pageId`, `pagePaths`, `locale`, `drawerHint`, and the shared Browser editing options; defaults set `canEdit: true` (there is no auth boundary), hide the Drawer's Dashboard/logout controls while keeping the position and Raurus UI theme switches, and supply Browser Drawer hint copy. Pass `@raurus/core/page-paths` path policies or an i18n adapter (`@raurus/paraglide`, `@raurus/next-intl`, `@raurus/i18next`) and the app-resolved locale to align Page identity with your i18n routing without declaring `@raurus/core` directly when using an adapter. Raurus interface copy is English-only. **Browser content** is per browser and origin, and IndexedDB can be cleared or evicted.

## Scripts

- `pnpm --filter @raurus/browser-react test` — run Chromium browser tests (workspace packages resolved from source)
- `pnpm --filter @raurus/browser-react typecheck` — build `@raurus/core`/`@raurus/browser` and run TypeScript check
- `pnpm --filter @raurus/browser-react build` — build `dist/`
