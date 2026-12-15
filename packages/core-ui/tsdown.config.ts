import { injectCssPlugin } from "@bosh-code/tsdown-plugin-inject-css";
import { tailwindPlugin } from "@bosh-code/tsdown-plugin-tailwindcss";
import { defineConfig } from "vite-plus/pack";

export default defineConfig({
    platform: "neutral",
    dts: true,
    exports: true,
    css: {
        transformer: "postcss",
    },
    entry: ["./src/index.ts"],
    plugins: [tailwindPlugin(), injectCssPlugin()],
    deps: {
        // tsdown <0.23 compatibility: resolve external dependency subpaths.
        // Remove to preserve subpath imports as written (the new default).
        // https://tsdown.dev/options/dependencies#deps-resolvedepsubpath
        resolveDepSubpath: true,
        neverBundle: ["@ui-sdk/core", "@ui-sdk/web"],
    },
});
