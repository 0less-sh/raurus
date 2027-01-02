# @raurus/client

## 0.2.0

### Minor Changes

- [#36](https://github.com/0less-sh/raurus/pull/36) [`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Share Placeholder shape/URL validation through `@raurus/core/placeholders`, add the framework-neutral page-bound `PageStore` seam and HTTP adapter in `@raurus/client`, and adapt the Browser Page store to that seam with `createBrowserPageStore`.

- [#36](https://github.com/0less-sh/raurus/pull/36) [`a7f585a`](https://github.com/0less-sh/raurus/commit/a7f585aa38edd4e0338683cdf6326230b995a9c0) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Add the framework-neutral `createPageClient`/`resolvePageTarget` server-backed Page state machine to `@raurus/client`, migrate React `useRaurusPage` onto it, and add Vue server-backed `useRaurusPage`/`RaurusPageProvider` parity. Vue now exports Page client snapshot/options/result types and the `RaurusPageProvider` component; React page paths/debounce constants re-export from `@raurus/client`.

### Patch Changes

- Updated dependencies [[`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411), [`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411)]:
  - @raurus/core@0.2.0
