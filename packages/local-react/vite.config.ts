import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

export default defineConfig({
    plugins: [react()],
    resolve: {
        tsconfigPaths: true,
    },
    test: {
        alias: {
            "@raurus/local": fileURLToPath(
                new URL("../local/src/index.ts", import.meta.url)
            ),
        },
        include: ["src/**/*.test.tsx"],
        browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [
                {
                    browser: "chromium",
                },
            ],
        },
    },
    pack: {
        platform: "neutral",
        dts: {
            generator: "tsrs",
        },
        entry: ["./src/index.ts"],
        // Entry chunks preserve `"use client"`; inner modules are bundled into them.
        checks: { moduleLevelDirective: false },
        deps: {
            // tsdown <0.23 compatibility: resolve external dependency subpaths.
            // Remove to preserve subpath imports as written (the new default).
            // https://tsdown.dev/options/dependencies#deps-resolvedepsubpath
            resolveDepSubpath: true,
            neverBundle: [
                "@raurus/core-ui",
                "@raurus/local",
                "@raurus/react",
                "react",
                "react-dom",
            ],
        },
    },
});
