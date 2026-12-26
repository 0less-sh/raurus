import { defineConfig } from "vite-plus";

export default defineConfig({
    test: { include: ["src/**/*.test.{ts,tsx}"], environment: "node" },
    pack: {
        platform: "neutral",
        dts: { generator: "tsrs" },
        entry: ["./src/index.tsx", "./src/server.ts"],
        // Entry chunks preserve `"use client"`; inner modules are bundled into them.
        checks: { moduleLevelDirective: false },
        deps: {
            neverBundle: [
                "@raurus/react",
                "@raurus/server",
                "next/navigation",
                "react",
                "react-dom",
            ],
        },
    },
});
