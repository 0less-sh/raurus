import { precompile } from "@ark/aot/unplugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
    resolve: {
        tsconfigPaths: true,
    },
    plugins: [tailwindcss(), tanstackStart(), precompile.vite(), react()],
    test: {
        include: ["e2e/**/*.test.ts"],
        environment: "node",
        testTimeout: 60_000,
        hookTimeout: 120_000,
    },
});
