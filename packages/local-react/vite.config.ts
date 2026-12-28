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
        checks: { moduleLevelDirective: false },
        deps: {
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
