import { readFileSync } from "node:fs";
import path from "node:path";

import type { Plugin } from "vite";

const RAW_CSS_TEXT_PLUGIN_NAME = "raurus-raw-css-text";
const RAW_CSS_SUFFIX = "?raw";
const RAW_CSS_VIRTUAL_PREFIX = "\0raw-css:";

const resolveRawCssText = (source: string, importer: string | undefined) => {
    if (!source.endsWith(`.css${RAW_CSS_SUFFIX}`) || importer === undefined) {
        return null;
    }

    const filePath = source.slice(0, -RAW_CSS_SUFFIX.length);

    return {
        id: `${RAW_CSS_VIRTUAL_PREFIX}${path.resolve(path.dirname(importer), filePath)}.js`,
        external: false,
    };
};

const loadRawCssText = (id: string) => {
    if (!id.startsWith(RAW_CSS_VIRTUAL_PREFIX)) {
        return null;
    }

    const cssPath = id.slice(RAW_CSS_VIRTUAL_PREFIX.length, -".js".length);

    return `export default ${JSON.stringify(readFileSync(cssPath, "utf-8"))};`;
};

/**
 * Imports `.css` files as raw strings during `vp pack`, which does not handle
 * Vite's `?raw` asset queries. Vite dev/build already provides `?raw`.
 */
export const rawCssTextPlugin = () =>
    ({
        name: RAW_CSS_TEXT_PLUGIN_NAME,
        resolveId: resolveRawCssText,
        load: loadRawCssText,
    }) satisfies Plugin;
