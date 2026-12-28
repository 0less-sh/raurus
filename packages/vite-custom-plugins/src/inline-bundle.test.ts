// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from "vite-plus/test";

import { inlineBundlePlugin } from "./inline-bundle";

const isString = (value: unknown): value is string => typeof value === "string";

describe(inlineBundlePlugin, () => {
    let directory: string;
    let entry: string;
    let plugin!: ReturnType<typeof inlineBundlePlugin>;

    beforeAll(() => {
        plugin = inlineBundlePlugin();
    });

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
        expect(plugin.name).toBe("raurus-inline-bundle");
        expect(plugin.enforce).toBe("pre");
    });

    it("resolves ?inline-bundle imports through the host resolver and caches virtual ids", async () => {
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

        const resolved = await plugin.resolveId.call(
            { resolve },
            "./client?inline-bundle",
            importer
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
            plugin.resolveId.call({ resolve }, "./client", importer)
        ).resolves.toBeNull();
        await expect(
            plugin.resolveId.call(
                { resolve },
                "./client?inline-bundle",
                undefined
            )
        ).resolves.toBeNull();
        await expect(
            plugin.resolveId.call(
                { resolve },
                "./missing?inline-bundle",
                importer
            )
        ).resolves.toBeNull();
    });

    it("bundles the resolved entry as a self-contained IIFE string", async () => {
        const id = `\0inline-bundle:${entry}`;
        const loaded = await plugin.load(id);

        expect(loaded).toBeTypeOf("string");

        if (!isString(loaded)) {
            throw new TypeError("Expected inline bundle module source.");
        }

        expect(loaded.startsWith("export default ")).toBeTruthy();
        expect(loaded.endsWith(";")).toBeTruthy();

        const bundleSource = loaded.slice("export default ".length, -1);
        const bundle: unknown = JSON.parse(bundleSource);

        expect(bundle).toBeTypeOf("string");

        if (!isString(bundle)) {
            throw new TypeError("Expected bundle code string.");
        }

        expect(bundle).toContain("INLINE_BUNDLE_MARKER");
        expect(bundle).toContain("console.log");
        expect(bundle).not.toContain("jsxDEV");

        const cached = await plugin.load(id);

        expect(cached).toBe(loaded);
    });

    it("ignores non-virtual module ids", async () => {
        await expect(plugin.load("/some/module.js")).resolves.toBeNull();
    });
});
