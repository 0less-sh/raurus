---
"@raurus/react": minor
---

Use the current URL pathname as the page id for `useRaurusPage`/`RaurusPageProvider`, so mounting the provider in a layout or root component keys pages by route path automatically. The `pageId` option is removed; the pathname comes from `usePathname()`.

- Add `usePathname()` (exported from `@raurus/react`), which tracks history updates and popstate and normalizes trailing slashes.
- Move `RaurusPageProvider` from each example page into the TanStack Start root document and the Vinext root layout, removing explicit `pageId` props and the per-page loading fallback wrapper.
