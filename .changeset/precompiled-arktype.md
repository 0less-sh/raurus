---
"@raurus/server": minor
---

Precompile ArkType definitions with `@ark/aot` across the workspace. `@raurus/server` opts into host-app AOT with `"ark": { "aot": true }` and moves `arktype` to a peer dependency, while its unit tests run through `precompile.vite()`. OpenAPI JSON Schema conversion now uses ArkType's Standard JSON Schema implementation (`~standard.jsonSchema`) instead of `@orpc/arktype`, so runtime Types and precompiled validators produce identical input/output schemas, with `ReadableStream` response bodies configured as binary. The TanStack Start, TanStack Start on Cloudflare, and Vinext examples use `precompile.vite()` and `ark.json` (`precompile.prune: false` avoids expensive whole-program scanning over the bundled server dependency during builds).
