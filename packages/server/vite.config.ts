import { readFileSync } from "node:fs";
import path from "node:path";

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
        dts: {
            generator: "tsrs",
        },
        css: false,
        exports: {
            packageJson: true,
        },
        plugins: [
            {
                name: "raw-css-text",
                resolveId(source, importer) {
                    if (
                        !source.endsWith(".css?raw") ||
                        importer === undefined
                    ) {
                        return null;
                    }
                    const filePath = source.slice(0, -"?raw".length);
                    return {
                        id: `\0raw-css:${path.resolve(path.dirname(importer), filePath)}.js`,
                        external: false,
                    };
                },
                load(id) {
                    if (!id.startsWith("\0raw-css:")) {
                        return null;
                    }
                    const cssPath = id.slice(
                        "\0raw-css:".length,
                        -".js".length
                    );
                    return `export default ${JSON.stringify(
                        readFileSync(cssPath, "utf-8")
                    )};`;
                },
            },
        ],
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
            // Node-only local adapters import built-ins; keep them external on the neutral platform.
            neverBundle: ["s3mini", /^node:/u],
        },
    },
});
