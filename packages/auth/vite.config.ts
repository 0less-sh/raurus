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
        dts: true,
        css: false,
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
        exports: {
            customExports(exports) {
                exports["./package.json"] = "./package.json";
                return exports;
            },
        },
        entry: ["./src/index.ts"],
    },
});
