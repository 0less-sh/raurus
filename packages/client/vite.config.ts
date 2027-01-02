import { defineConfig } from "vite-plus";

export default defineConfig({
    test: {
        include: ["src/**/*.test.ts"],
        environment: "node",
    },
    pack: {
        platform: "neutral",
        dts: {
            generator: "tsrs",
        },
        entry: ["./src/index.ts"],
        deps: {
            resolveDepSubpath: true,
            neverBundle: [
                "@raurus/core",
                "@raurus/core/page-paths",
                "@raurus/core/placeholders",
            ],
        },
    },
});
