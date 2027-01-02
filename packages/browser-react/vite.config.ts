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
            "@raurus/browser": fileURLToPath(
                new URL("../browser/src/index.ts", import.meta.url)
            ),
            "@raurus/core/page-paths": fileURLToPath(
                new URL("../core/src/util/page-paths.ts", import.meta.url)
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
        checks: { moduleLevelDirective: false },
        deps: {
            resolveDepSubpath: true,
            neverBundle: [
                "@raurus/core",
                "@raurus/browser",
                "@raurus/core/page-paths",
                "@raurus/core/pathname",
                "@raurus/react",
                "react",
                "react-dom",
            ],
        },
    },
});
