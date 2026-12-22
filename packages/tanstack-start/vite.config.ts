import { defineConfig } from "vite-plus";

export default defineConfig({
    test: { include: ["src/**/*.test.ts"], environment: "node" },
    pack: {
        platform: "neutral",
        dts: true,
        entry: ["./src/index.tsx", "./src/server.ts"],
        deps: {
            neverBundle: [
                "@raurus/react",
                "@raurus/server",
                "@tanstack/react-router",
                "@tanstack/react-start",
                "react",
                "react-dom",
            ],
        },
    },
});
