---
"@raurus/core": minor
"@raurus/react": patch
---

Add framework-agnostic `resolvePlaceholderRender` and `getInitialPlaceholder` to `@raurus/core` for shared Placeholder SSR semantics, and render initial server snapshot Placeholder values directly in `RaurusEditable` server HTML (text, image, and link) so visitors and non-edit pages no longer flash authored JSX defaults before stored values apply on the client.
