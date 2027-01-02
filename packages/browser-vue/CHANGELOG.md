# @raurus/browser-vue

## 0.2.0

### Minor Changes

- [#36](https://github.com/0less-sh/raurus/pull/36) [`3f4aa34`](https://github.com/0less-sh/raurus/commit/3f4aa347cb60f01b9d6272ca3f1ac2aeb7bc9559) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Add the framework-neutral `createBrowserRaurusBinding` controller-to-Provider binding to `@raurus/browser` (Page id resolution with `pagePaths`/`locale`, controller reuse/disposal, Provider props/state, clear generation, error normalization, and defaults), and migrate `@raurus/browser-react` and `@raurus/browser-vue` to thin reactive wrappers over it.

- [#36](https://github.com/0less-sh/raurus/pull/36) [`591d0a2`](https://github.com/0less-sh/raurus/commit/591d0a20b2881d269b4f8a38e166cb2ed94096b5) Thanks [@RayhanHamada](https://github.com/RayhanHamada)! - Add Vue 3 integration and Browser editing bindings:

  - New `@raurus/vue` package: Vue 3 components and composables over `@raurus/core`, including `RaurusProvider`, `RaurusEditable`, categorized `RaurusEditableText`/`RaurusEditableLink`/`RaurusEditableImage`, `RaurusDrawer`/`RaurusLauncher`/`RaurusIdTooltip`, `useRaurus`, reactive `usePathname`, Page path/theme re-exports, Storybook stories, and browser unit tests.
  - New `@raurus/browser-vue` package: optional `useRaurusBrowser` and `RaurusBrowserProvider` bindings over `@raurus/browser` and `@raurus/vue` with IndexedDB Browser editing persistence.
  - New `examples/vue-no-server` example with dynamic URL navigation, per-Page Browser content, and Playwright/Vitest E2E coverage; integrate Vue into root docs, integration tracking, and the docs site.

### Patch Changes

- Updated dependencies [[`3f4aa34`](https://github.com/0less-sh/raurus/commit/3f4aa347cb60f01b9d6272ca3f1ac2aeb7bc9559), [`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411), [`a87dbd8`](https://github.com/0less-sh/raurus/commit/a87dbd87754c3c0a8ce3f1c6cacc337660752411), [`a7f585a`](https://github.com/0less-sh/raurus/commit/a7f585aa38edd4e0338683cdf6326230b995a9c0), [`591d0a2`](https://github.com/0less-sh/raurus/commit/591d0a20b2881d269b4f8a38e166cb2ed94096b5)]:
  - @raurus/browser@0.2.0
  - @raurus/core@0.2.0
  - @raurus/vue@0.2.0
