import { readFileSync } from "node:fs";
import path from "node:path";

import type { Plugin } from "vite";

/**
 * Imports `.css` files as raw strings during `vp pack`, which does not handle
 * Vite's `?raw` asset queries. Vite dev/build already provides `?raw`.
 */
export const rawCssTextPlugin = (): Plugin => ({
    name: "raurus-raw-css-text",
    resolveId(source, importer) {
        if (!source.endsWith(".css?raw") || importer === undefined) {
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
        const cssPath = id.slice("\0raw-css:".length, -".js".length);
        return `export default ${JSON.stringify(readFileSync(cssPath, "utf-8"))};`;
    },
});
