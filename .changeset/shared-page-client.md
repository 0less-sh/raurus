---
"@raurus/client": minor
"@raurus/react": minor
"@raurus/vue": minor
---

Add the framework-neutral `createPageClient`/`resolvePageTarget` server-backed Page state machine to `@raurus/client`, migrate React `useRaurusPage` onto it, and add Vue server-backed `useRaurusPage`/`RaurusPageProvider` parity. Vue now exports Page client snapshot/options/result types and the `RaurusPageProvider` component; React page paths/debounce constants re-export from `@raurus/client`.
