---
"@raurus/vue": minor
"@raurus/browser-vue": minor
---

Add Vue 3 integration and Browser editing bindings:

- New `@raurus/vue` package: Vue 3 components and composables over `@raurus/core`, including `RaurusProvider`, `RaurusEditable`, categorized `RaurusEditableText`/`RaurusEditableLink`/`RaurusEditableImage`, `RaurusDrawer`/`RaurusLauncher`/`RaurusIdTooltip`, `useRaurus`, reactive `usePathname`, Page path/theme re-exports, Storybook stories, and browser unit tests.
- New `@raurus/browser-vue` package: optional `useRaurusBrowser` and `RaurusBrowserProvider` bindings over `@raurus/browser` and `@raurus/vue` with IndexedDB Browser editing persistence.
- New `examples/vue-no-server` example with dynamic URL navigation, per-Page Browser content, and Playwright/Vitest E2E coverage; integrate Vue into root docs, integration tracking, and the docs site.
