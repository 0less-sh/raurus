import { readFileSync } from "node:fs";
import path from "node:path";

import type { Plugin } from "vite";

import {
    RAW_CSS_SUFFIX,
    RAW_CSS_TEXT_PLUGIN_NAME,
    RAW_CSS_VIRTUAL_PREFIX,
} from "./constants";

/**
 * Imports `.css` files as raw strings during `vp pack`, which does not handle
 * Vite's `?raw` asset queries. Vite dev/build already provides `?raw`.
 */
export const rawCssTextPlugin = (): Plugin => ({
    name: RAW_CSS_TEXT_PLUGIN_NAME,
    resolveId(source, importer) {
        if (
            !source.endsWith(`.css${RAW_CSS_SUFFIX}`) ||
            importer === undefined
        ) {
            return null;
        }
        const filePath = source.slice(0, -RAW_CSS_SUFFIX.length);
        return {
            id: `${RAW_CSS_VIRTUAL_PREFIX}${path.resolve(path.dirname(importer), filePath)}.js`,
            external: false,
        };
    },
    load(id) {
        if (!id.startsWith(RAW_CSS_VIRTUAL_PREFIX)) {
            return null;
        }
        const cssPath = id.slice(RAW_CSS_VIRTUAL_PREFIX.length, -".js".length);
        return `export default ${JSON.stringify(readFileSync(cssPath, "utf-8"))};`;
    },
});
