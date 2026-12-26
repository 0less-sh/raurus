import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
    plugins: [react()],
    test: {
        include: ["e2e/**/*.test.ts"],
        environment: "node",
        testTimeout: 30_000,
        hookTimeout: 60_000,
    },
});
