import path from "node:path";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

export default defineConfig({
    plugins: [react(), tailwindcss()],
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
        entry: ["./src/index.ts"],
        checks: { moduleLevelDirective: false },
        deps: {
            resolveDepSubpath: true,
            neverBundle: [
                "@raurus/client",
                "@raurus/core",
                "@raurus/core/page-paths",
                "@raurus/core/pathname",
                "@ui-sdk/core",
                "@ui-sdk/react",
                "react",
                "react-dom",
            ],
        },
    },
});
