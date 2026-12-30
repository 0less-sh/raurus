---
"@raurus/browser": patch
"@raurus/browser-react": patch
"@raurus/core": patch
"@raurus/i18next": patch
"@raurus/next-intl": patch
"@raurus/paraglide": patch
"@raurus/react": patch
"@raurus/server": patch
"@raurus/tstart-react": patch
"@raurus/vinext": patch
---

Make all public `@raurus/*` packages ready for npm publication: add package READMEs for `@raurus/react` and `@raurus/server`, include the MIT license with every public package, add `prepublishOnly` build hooks to `@raurus/react`, `@raurus/tstart-react`, and `@raurus/vinext`, add author metadata to `@raurus/tstart-react` and `@raurus/vinext`, and remove the leftover `bumpp` release script and devDependency from `@raurus/react` now that releases use Changesets. `@raurus/vite-custom-plugins` and `@raurus/e2e` remain private and unpublished.
