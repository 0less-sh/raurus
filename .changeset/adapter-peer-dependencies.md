---
"@raurus/tstart-react": minor
"@raurus/vinext": minor
---

Declare each adapter's meta-framework as a peer dependency instead of only a dependency or devDependency: `@raurus/tstart-react` peers on `@tanstack/react-start` and `@tanstack/react-router` (removing the unused `@tanstack/router-core` dependency), and `@raurus/vinext` peers on `vinext`. Local devDependencies remain for typechecking and tests. Package READMEs and example READMEs document the required peer dependencies.
