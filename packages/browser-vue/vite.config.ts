import { fileURLToPath } from "node:url";

import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

export default defineConfig({
    plugins: [vue()],
    test: {
        alias: {
            "@raurus/browser": fileURLToPath(
                new URL("../browser/src/index.ts", import.meta.url)
            ),
            "@raurus/core/page-paths": fileURLToPath(
                new URL("../core/src/util/page-paths.ts", import.meta.url)
            ),
            "@raurus/vue": fileURLToPath(
                new URL("../vue/src/index.ts", import.meta.url)
            ),
            "@": fileURLToPath(new URL("../browser/src", import.meta.url)),
        },
        include: ["src/**/*.test.ts"],
        browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: "chromium" }],
        },
    },
    pack: {
        platform: "neutral",
        dts: { generator: "tsrs" },
        entry: ["./src/index.ts"],
        deps: {
            resolveDepSubpath: true,
            neverBundle: [
                "@raurus/core",
                "@raurus/core/page-paths",
                "@raurus/core/pathname",
                "@raurus/browser",
                "@raurus/vue",
                "@ui-sdk/core",
                "@ui-sdk/vue",
                "vue",
            ],
        },
    },
});
