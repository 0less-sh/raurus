import { defineConfig } from "vite-plus/pack";

export default defineConfig([
  {
    deps: {
      // tsdown <0.23 compatibility: resolve external dependency subpaths.
      // Remove to preserve subpath imports as written (the new default).
      // https://tsdown.dev/options/dependencies#deps-resolvedepsubpath
      resolveDepSubpath: true,
    },
    dts: true,
    exports: true,
    minify: true,
    entry: [
      "src/index.ts",
      "src/core/index.ts",
      "src/runtime/index.ts",
      "src/logger/index.ts",
      "src/adapters/index.ts",
      "src/adapters/*/index.ts",
    ],
  },
]);
