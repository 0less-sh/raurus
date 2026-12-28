import path from "node:path";

import { build } from "vite";
import type { Plugin } from "vite";

const INLINE_BUNDLE_PLUGIN_NAME = "raurus-inline-bundle";
const INLINE_BUNDLE_SUFFIX = "?inline-bundle";
const INLINE_BUNDLE_VIRTUAL_PREFIX = "\0inline-bundle:";

const extractBundleCode = (result: unknown): string => {
    const outputs: unknown[] = Array.isArray(result) ? result : [result];

    for (const output of outputs) {
        if (
            typeof output !== "object" ||
            output === null ||
            !("output" in output) ||
            !Array.isArray(output.output)
        ) {
            continue;
        }

        for (const item of output.output as unknown[]) {
            if (
                typeof item === "object" &&
                item !== null &&
                "type" in item &&
                item.type === "chunk" &&
                "code" in item &&
                typeof item.code === "string"
            ) {
                return item.code;
            }
        }
    }

    throw new Error("Inline bundle build produced no JavaScript chunk.");
};

/**
 * Bundles a client entry as a self-contained IIFE and returns its code as a
 * string. Used during `vp pack` so server-rendered admin pages can serve a
 * browser bundle without filesystem access at runtime.
 */
export const inlineBundlePlugin = (): Plugin => {
    const bundles = new Map<string, Promise<string>>();

    const loadBundle = async (entry: string): Promise<string> => {
        const existing = bundles.get(entry);

        if (existing !== undefined) {
            return await existing;
        }

        const pending = (async () => {
            const result = await build({
                configFile: false,
                logLevel: "silent",
                mode: "production",
                define: {
                    "process.env.NODE_ENV": JSON.stringify("production"),
                },
                oxc: {
                    jsx: {
                        runtime: "automatic",
                        development: false,
                    },
                },
                root: path.dirname(entry),
                build: {
                    write: false,
                    target: "es2022",
                    minify: true,
                    rolldownOptions: {
                        input: entry,
                        output: {
                            format: "iife",
                            entryFileNames: "bundle.js",
                        },
                    },
                },
            });

            return extractBundleCode(result);
        })();

        bundles.set(entry, pending);

        return await pending;
    };

    return {
        name: INLINE_BUNDLE_PLUGIN_NAME,
        enforce: "pre",
        async resolveId(source, importer) {
            if (
                !source.endsWith(INLINE_BUNDLE_SUFFIX) ||
                importer === undefined
            ) {
                return null;
            }

            const request = source.slice(0, -INLINE_BUNDLE_SUFFIX.length);

            const resolved = await this.resolve(request, importer, {
                skipSelf: true,
            });

            if (resolved === null) {
                return null;
            }

            return `${INLINE_BUNDLE_VIRTUAL_PREFIX}${resolved.id}`;
        },
        async load(id) {
            if (!id.startsWith(INLINE_BUNDLE_VIRTUAL_PREFIX)) {
                return null;
            }

            const entry = id.slice(INLINE_BUNDLE_VIRTUAL_PREFIX.length);
            const code = await loadBundle(entry);

            return `export default ${JSON.stringify(code)};`;
        },
    };
};
