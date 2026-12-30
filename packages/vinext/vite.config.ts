import { fileURLToPath } from "node:url";

import { defineConfig } from "vite-plus";

export default defineConfig({
    test: {
        include: ["src/**/*.test.{ts,tsx}"],
        environment: "node",
        alias: {
            "next/navigation": fileURLToPath(
                new URL(
                    "node_modules/vinext/dist/shims/navigation.js",
                    import.meta.url
                )
            ),
        },
    },
    pack: {
        platform: "neutral",
        dts: { generator: "tsrs" },
        entry: ["./src/index.tsx", "./src/server.ts"],
        checks: { moduleLevelDirective: false },
        deps: {
            neverBundle: [
                "@raurus/react",
                "@raurus/server",
                "@raurus/core/page-paths",
                "next/navigation",
                "react",
                "react-dom",
            ],
        },
    },
});
