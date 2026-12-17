import { defineConfig } from "vite-plus";

export default defineConfig({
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
        dts: true,
        exports: {
            customExports(exports) {
                exports["./package.json"] = "./package.json";
                return exports;
            },
        },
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
        ],
        deps: {
            neverBundle: ["s3mini"],
        },
    },
});
