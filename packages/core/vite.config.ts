import path from "node:path";

import { injectCssPlugin } from "@bosh-code/tsdown-plugin-inject-css";
import { tailwindPlugin } from "@bosh-code/tsdown-plugin-tailwindcss";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

export default defineConfig({
    plugins: [tailwindcss()],
    resolve: {
        tsconfigPaths: true,
    },
    test: {
        clearMocks: false,
        sharedViteServer: false,
        passWithNoTests: true,
        projects: [
            {
                extends: true,
                test: {
                    name: "unit",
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
            },
            {
                extends: true,
                plugins: [
                    storybookTest({
                        configDir: path.join(import.meta.dirname, ".storybook"),
                    }),
                ],
                test: {
                    name: "storybook",
                    browser: {
                        locators: {
                            exact: false,
                        },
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
            },
        ],
    },
    pack: {
        platform: "neutral",
        dts: {
            generator: "tsrs",
        },
        css: {
            transformer: "postcss",
        },
        entry: [
            "./src/index.ts",
            "./src/placeholders.ts",
            "./src/util/page-paths.ts",
            "./src/util/pathname.ts",
            "./src/util/theme.ts",
        ],
        plugins: [tailwindPlugin(), injectCssPlugin()],
        deps: {
            resolveDepSubpath: true,
            neverBundle: ["@ui-sdk/core", "@ui-sdk/web"],
        },
    },
});
