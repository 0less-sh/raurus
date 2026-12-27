import { precompile } from "@ark/aot/unplugin";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

const e2eStateDir = process.env["RAURUS_E2E_STATE_DIR"];

export default defineConfig(({ mode }) => {
    const isTest = mode === "test";
    return {
        resolve: {
            tsconfigPaths: true,
        },
        plugins: isTest
            ? []
            : [
                  tailwindcss(),
                  cloudflare({
                      viteEnvironment: { name: "ssr" },
                      ...(e2eStateDir === undefined
                          ? {}
                          : {
                                persistState: { path: e2eStateDir },
                                inspectorPort: false,
                            }),
                  }),
                  tanstackStart(),
                  precompile.vite(),
                  react(),
              ],
        test: {
            include: ["e2e/**/*.test.ts"],
            environment: "node",
            testTimeout: 60_000,
            hookTimeout: 120_000,
        },
    };
});
