import path from "node:path";

import { injectCssPlugin } from "@bosh-code/tsdown-plugin-inject-css";
import { tailwindPlugin } from "@bosh-code/tsdown-plugin-tailwindcss";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
export default defineConfig({
    plugins: [react()],
    test: {
        // Vitest v4 compatibility: preserve mock call history.
        // Remove after tests no longer rely on calls from setup or earlier tests.
        // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
        // https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
        clearMocks: false,
        // Vitest v4 compatibility: keep separate Vite servers for inline projects.
        // Remove when plugins and config hooks can run once for shared projects.
        // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
        // https://vitest.dev/guide/migration/#inline-projects-share-the-vite-server-by-default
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
                    // The plugin will run tests for the stories defined in your Storybook config
                    // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
                    storybookTest({
                        configDir: path.join(import.meta.dirname, ".storybook"),
                    }),
                ],
                test: {
                    name: "storybook",
                    browser: {
                        locators: {
                            // Vitest v4 compatibility: keep partial, case-insensitive locator matching.
                            // Remove after updating locators for full, case-sensitive matches.
                            // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
                            // https://vitest.dev/guide/migration/#locators-are-strict-by-default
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
            tsc: {
                eager: true,
            },
        },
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
            alwaysBundle: ["@raurus/core-ui"],
            dts: {
                alwaysBundle: ["@raurus/core-ui"],
            },
            neverBundle: [
                "@ui-sdk/core",
                "@ui-sdk/react",
                "react",
                "react-dom",
            ],
        },
    },
});
