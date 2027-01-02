# @raurus/vue

## 0.2.0

### Minor Changes

- [#36](https://github.com/0less-sh/raurus/pull/36) [`a7f585a`](https://github.com/0less-sh/raurus/commit/a7f585aa38edd4e0338683cdf6326230b995a9c0) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Add the framework-neutral `createPageClient`/`resolvePageTarget` server-backed Page state machine to `@raurus/client`, migrate React `useRaurusPage` onto it, and add Vue server-backed `useRaurusPage`/`RaurusPageProvider` parity. Vue now exports Page client snapshot/options/result types and the `RaurusPageProvider` component; React page paths/debounce constants re-export from `@raurus/client`.

- [#36](https://github.com/0less-sh/raurus/pull/36) [`591d0a2`](https://github.com/0less-sh/raurus/commit/591d0a20b2881d269b4f8a38e166cb2ed94096b5) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Add Vue 3 integration and Browser editing bindings:

  - New `@raurus/vue` package: Vue 3 components and composables over `@raurus/core`, including `RaurusProvider`, `RaurusEditable`, categorized `RaurusEditableText`/`RaurusEditableLink`/`RaurusEditableImage`, `RaurusDrawer`/`RaurusLauncher`/`RaurusIdTooltip`, `useRaurus`, reactive `usePathname`, Page path/theme re-exports, Storybook stories, and browser unit tests.
  - New `@raurus/browser-vue` package: optional `useRaurusBrowser` and `RaurusBrowserProvider` bindings over `@raurus/browser` and `@raurus/vue` with IndexedDB Browser editing persistence.
  - New `examples/vue-no-server` example with dynamic URL navigation, per-Page Browser content, and Playwright/Vitest E2E coverage; integrate Vue into root docs, integration tracking, and the docs site.

### Patch Changes

- Updated dependencies [[`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411), [`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411), [`a7f585a`](https://github.com/0less-sh/raurus/commit/a7f585aa38edd4e0338683cdf6326230b995a9c0)]:
  - @raurus/core@0.2.0
  - @raurus/client@0.2.0
