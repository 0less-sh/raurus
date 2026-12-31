import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

export default defineConfig({
    resolve: {
        tsconfigPaths: true,
    },
    test: {
        include: ["src/**/*.test.ts"],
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
        deps: {
            neverBundle: [
                "@raurus/core",
                "@raurus/core/page-paths",
                "@raurus/core/placeholders",
                "@raurus/client",
            ],
        },
    },
});
