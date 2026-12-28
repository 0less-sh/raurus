// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { inlineBundlePlugin } from "./inline-bundle";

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

describe(inlineBundlePlugin, () => {
    let directory: string;
    let entry: string;

    beforeEach(async () => {
        directory = await mkdtemp(
            path.join(tmpdir(), "raurus-inline-bundle-test-")
        );
        entry = path.join(directory, "client.ts");
        await writeFile(
            entry,
            'export const marker = "INLINE_BUNDLE_MARKER";\nconsole.log(marker);\n',
            "utf-8"
        );
    });

    afterEach(async () => {
        await rm(directory, { recursive: true, force: true });
    });

    it("uses an enforce-pre plugin identity", () => {
        const plugin = inlineBundlePlugin();

        expect(plugin.name).toBe("raurus-inline-bundle");
        expect(plugin.enforce).toBe("pre");
    });

    it("resolves ?inline-bundle imports through the host resolver and caches virtual ids", async () => {
        const plugin = inlineBundlePlugin();
        const importer = path.join(directory, "entry.ts");

        const resolveCalls: {
            request: string;
            importer: string;
            options: unknown;
        }[] = [];

        const resolve = async (
            request: string,
            from: string,
            options?: { skipSelf?: boolean }
        ) => {
            await Promise.resolve();
            resolveCalls.push({ request, importer: from, options });

            return request === "./missing"
                ? null
                : { id: entry, external: false };
        };

        const resolved = await callHook(
            plugin.resolveId,
            ["./client?inline-bundle", importer],
            { resolve }
        );

        expect(resolved).toBe(`\0inline-bundle:${entry}`);
        expect(resolveCalls).toStrictEqual([
            {
                request: "./client",
                importer,
                options: { skipSelf: true },
            },
        ]);

        await expect(
            callHook(plugin.resolveId, ["./client", importer], {
                resolve,
            })
        ).resolves.toBeNull();
        await expect(
            callHook(plugin.resolveId, ["./client?inline-bundle", undefined])
        ).resolves.toBeNull();
        await expect(
            callHook(plugin.resolveId, ["./missing?inline-bundle", importer], {
                resolve,
            })
        ).resolves.toBeNull();
    });

    it("bundles the resolved entry as a self-contained IIFE string", async () => {
        const plugin = inlineBundlePlugin();
        const id = `\0inline-bundle:${entry}`;
        const loaded = await callHook(plugin.load, [id]);

        expect(loaded).toBeTypeOf("string");

        if (typeof loaded !== "string") {
            throw new TypeError("Expected inline bundle module source.");
        }

        expect(loaded.startsWith("export default ")).toBeTruthy();
        expect(loaded.endsWith(";")).toBeTruthy();

        const bundleSource = loaded.slice("export default ".length, -1);
        const bundle: unknown = JSON.parse(bundleSource);

        expect(bundle).toBeTypeOf("string");

        if (typeof bundle !== "string") {
            throw new TypeError("Expected bundle code string.");
        }

        expect(bundle).toContain("INLINE_BUNDLE_MARKER");
        expect(bundle).toContain("console.log");
        expect(bundle).not.toContain("jsxDEV");

        const cached = await callHook(plugin.load, [id]);

        expect(cached).toBe(loaded);
    });

    it("ignores non-virtual module ids", async () => {
        const plugin = inlineBundlePlugin();

        await expect(
            callHook(plugin.load, ["/some/module.js"])
        ).resolves.toBeNull();
    });
});
