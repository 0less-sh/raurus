# @raurus/local-react

React 19 Local editing bindings for Raurus: `useRaurusLocal` and `RaurusLocalProvider`, composing `@raurus/local` with `@raurus/react`. Shared workspace conventions live in [AGENTS.md](../../AGENTS.md).

## Usage

Import React components and the Provider from `@raurus/react`, and Local editing bindings from `@raurus/local-react`:

```tsx
import { useRaurusLocal } from "@raurus/local-react";
import { RaurusEditableText, RaurusProvider } from "@raurus/react";

export const Page = () => {
    const local = useRaurusLocal();

    if (!local.ready) {
        return null;
    }

    return (
        <RaurusProvider key={local.providerKey} {...local.providerProps}>
            <RaurusEditableText as="h1" id="hero-title">
                Edit this page
            </RaurusEditableText>
        </RaurusProvider>
    );
};
```

For apps that do not need `clear()`, `flush()`, or session state, `RaurusLocalProvider` wraps the same setup and shows `fallback` while Local content loads. Both wrap `createLocalRaurusController` from `@raurus/local`; Local editing defaults set `canEdit: true` (there is no auth boundary), hide the Drawer's Dashboard/logout controls, and supply local Drawer hint copy. **Local content** is per browser and origin, and IndexedDB can be cleared or evicted.

## Scripts

- `pnpm --filter @raurus/local-react test` — run Chromium browser tests (workspace packages resolved from source)
- `pnpm --filter @raurus/local-react typecheck` — build `@raurus/core-ui`/`@raurus/local` and run TypeScript check
- `pnpm --filter @raurus/local-react build` — build `dist/`
