import { precompile } from "@ark/aot/unplugin";
import {
    inlineBundlePlugin,
    rawCssTextPlugin,
} from "@raurus/vite-custom-plugins";
import { defineConfig } from "vite-plus";

export default defineConfig({
    plugins: [precompile.vite(), inlineBundlePlugin()],
    test: {
        include: ["src/**/*.test.ts"],
        projects: [
            {
                extends: true,
                test: {
                    name: "unit",
                    environment: "node",
                },
            },
        ],
    },
    pack: {
        platform: "neutral",
        dts: {
            generator: "tsrs",
        },
        css: false,
        exports: {
            packageJson: true,
        },
        plugins: [rawCssTextPlugin(), inlineBundlePlugin()],
        entry: [
            "./src/index.ts",
            "./src/storage/s3mini.ts",
            "./src/database/memory.ts",
            "./src/database/d1.ts",
            "./src/database/turso.ts",
            "./src/database/postgres.ts",
            "./src/database/mongo.ts",
            "./src/database/sql.ts",
            "./src/database/local.ts",
            "./src/storage/local.ts",
            "./src/storage/r2.ts",
        ],
        deps: {
            neverBundle: [
                "@raurus/core/page-paths",
                "@raurus/core/placeholders",
                "s3mini",
                /^node:/u,
            ],
        },
    },
});
