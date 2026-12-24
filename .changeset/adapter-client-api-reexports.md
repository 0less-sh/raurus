---
"@raurus/tstart-react": minor
"@raurus/vinext": minor
---

Rename the TanStack Start React adapter package to `@raurus/tstart-react`. Re-export the `@raurus/react` client API and forward its `style.css` export from both `@raurus/tstart-react` and `@raurus/vinext`, so TanStack Start and Vinext applications can import Raurus components, providers, hooks, types, and CSS from their framework adapter without a direct `@raurus/react` dependency. Examples now use these adapter entrypoints and stylesheet paths.
