import path from "node:path";

import { build } from "vite";
import type { Plugin } from "vite";

const INLINE_BUNDLE_PLUGIN_NAME = "raurus-inline-bundle";
const INLINE_BUNDLE_SUFFIX = "?inline-bundle";
const INLINE_BUNDLE_VIRTUAL_PREFIX = "\0inline-bundle:";

interface InlineBundleContext {
    resolve: (
        request: string,
        importer: string,
        options: { skipSelf: boolean }
    ) => Promise<{ id: string } | null>;
}

const extractBundleCode = (result: Awaited<ReturnType<typeof build>>) => {
    const outputs = Array.isArray(result) ? result : [result];

    for (const output of outputs) {
        if (!("output" in output)) {
            continue;
        }

        for (const item of output.output) {
            if (item.type === "chunk") {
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
export const inlineBundlePlugin = () => {
    const bundles = new Map<string, Promise<string>>();

    const loadBundle = async (entry: string) => {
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

    const loadInlineBundle = async (id: string) => {
        if (!id.startsWith(INLINE_BUNDLE_VIRTUAL_PREFIX)) {
            return null;
        }

        const entry = id.slice(INLINE_BUNDLE_VIRTUAL_PREFIX.length);
        const code = await loadBundle(entry);

        return `export default ${JSON.stringify(code)};`;
    };

    return {
        name: INLINE_BUNDLE_PLUGIN_NAME,
        enforce: "pre",
        async resolveId(this: InlineBundleContext, source, importer) {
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
        load: loadInlineBundle,
    } satisfies Plugin;
};
