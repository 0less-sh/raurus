# @raurus/client

Framework-neutral page persistence seam, HTTP adapter, and shared page client for server-backed Raurus page content.

`@raurus/client` defines one page-bound `PageStore` contract for server and browser persistence so framework bindings and server-backed page clients do not reimplement load/save/publish/upload flows. `createHttpPageStore` implements the Raurus server content API and three-step asset upload protocol over an injectable fetch.

## Install

```sh
pnpm add @raurus/client
```

## Usage

```ts
import { createHttpPageStore } from "@raurus/client";

const store = createHttpPageStore({
    pageId: "/about",
    // apiPath: "/_raurus/api", // default
    // adminPath: "/_raurus", // default
});

const published = await store.loadPublished();
const draft = await store.loadDraft();

await store.savePlaceholder({
    placeholder_id: "hero",
    type: "text",
    content: "Draft heading",
});
await store.publish();
```

`PageStore` methods are bound to the Page id passed to the factory: `loadPublished`, `loadPublishedPlaceholders?`, `loadDraft`, `savePlaceholder`, `publish`, `uploadImage`, `checkSession`, and optional `clear`. `PageAuthorizationError` marks 401/403 responses so clients can revoke Edit capability and prompt sign-in.

`createPageClient` wraps any `PageStore` in the framework-neutral page state machine used by framework hooks:

```ts
import { createHttpPageStore, createPageClient } from "@raurus/client";

const client = createPageClient({
    store: createHttpPageStore({ pageId: "/about" }),
    pageId: "/about",
    debounceMs: 700,
});

const unsubscribe = client.subscribe(() => console.log(client.getState()));
client.start();
// ...
client.dispose();
```

The client handles Published/Draft loading, session revalidation on focus/visibility, serialized debounced saves, dirty/unpublished-Draft state, Publish, image upload, and navigation/leave guards. `resolvePageTarget` resolves Page ids from pathnames, `pagePaths`, locales, and SSR snapshots.

`@raurus/browser` implements the same seam with `createBrowserPageStore`, translating browser assets to and from object URLs. Framework packages build their reactive page clients over this contract.

## Scripts

- `pnpm --filter @raurus/client build` — build with `vp pack`.
- `pnpm --filter @raurus/client test` — build `@raurus/core` and run Node unit tests.
- `pnpm --filter @raurus/client typecheck` — build `@raurus/core` and check types.
