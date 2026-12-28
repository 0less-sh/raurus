// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { rawCssTextPlugin } from "./raw-css-text";

const callHook = (
    hook: unknown,
    args: readonly unknown[],
    thisArg?: unknown
): unknown => {
    if (typeof hook !== "function") {
        throw new TypeError("Expected a function-valued plugin hook.");
    }

    return Reflect.apply(hook, thisArg, [...args]);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

describe(rawCssTextPlugin, () => {
    let directory: string;

    beforeEach(async () => {
        directory = await mkdtemp(path.join(tmpdir(), "raurus-raw-css-test-"));
        await writeFile(
            path.join(directory, "sample.css"),
            "body { color: red; }\n",
            "utf-8"
        );
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    it("resolves relative and absolute .css?raw imports to virtual modules", () => {
        const plugin = rawCssTextPlugin();
        const importer = path.join(directory, "entry.ts");

        const relative = callHook(plugin.resolveId, [
            "./sample.css?raw",
            importer,
        ]);

        expect(relative).toStrictEqual({
            id: `\0raw-css:${path.join(directory, "sample.css")}.js`,
            external: false,
        });

        const absolute = callHook(plugin.resolveId, [
            `${path.join(directory, "sample.css")}?raw`,
            importer,
        ]);

        expect(isRecord(absolute) ? absolute["id"] : null).toBe(
            `\0raw-css:${path.join(directory, "sample.css")}.js`
        );
    });

    it("ignores other queries, non-CSS files, and missing importers", () => {
        const plugin = rawCssTextPlugin();
        const importer = path.join(directory, "entry.ts");

        for (const [source, from] of [
            ["./sample.css", importer],
            ["./sample.css?url", importer],
            ["./sample.js?raw", importer],
            ["./sample.css?raw", undefined],
        ] as const) {
            expect(callHook(plugin.resolveId, [source, from])).toBeNull();
        }
    });

    it("loads virtual module ids as JSON-escaped raw CSS text", async () => {
        const plugin = rawCssTextPlugin();
        const vendor = path.join(directory, "vendor.css");
        const css = 'a { color: blue; } /* "quote" */';
        await writeFile(vendor, css, "utf-8");
        const loaded = callHook(plugin.load, [`\0raw-css:${vendor}.js`]);

        expect(loaded).toBe(`export default ${JSON.stringify(css)};`);
    });

    it("throws when loading a missing CSS file", () => {
        const plugin = rawCssTextPlugin();

        expect(() =>
            callHook(plugin.load, [
                `\0raw-css:${path.join(directory, "missing.css")}.js`,
            ])
        ).toThrow("ENOENT");
    });

    it("returns null for unrelated module ids", () => {
        const plugin = rawCssTextPlugin();

        expect(callHook(plugin.load, ["/some/module.js"])).toBeNull();
        expect(callHook(plugin.load, ["css:styles.css"])).toBeNull();
    });
});
