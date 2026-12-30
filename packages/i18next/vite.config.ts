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
            neverBundle: ["@raurus/core/page-paths"],
        },
    },
});
