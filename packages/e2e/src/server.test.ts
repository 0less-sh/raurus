// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { existsSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import {
    findWorkspaceRoot,
    getAvailablePort,
    resolveWorkspaceBin,
} from "./server";

describe("E2E server helpers", () => {
    it("finds the workspace root and installed workspace binaries", () => {
        const root = findWorkspaceRoot();

        expect(existsSync(`${root}/pnpm-workspace.yaml`)).toBeTruthy();
        expect(existsSync(resolveWorkspaceBin("vp"))).toBeTruthy();
        expect(existsSync(resolveWorkspaceBin("tsc"))).toBeTruthy();
    });

    it("allocates distinct localhost ports", async () => {
        const first = await getAvailablePort();
        const second = await getAvailablePort();

        expect(Number.isInteger(first)).toBeTruthy();
        expect(first).toBeGreaterThan(0);
        expect(first).toBeLessThan(65_536);
        expect(second).toBeGreaterThan(0);
        expect(second).not.toBe(first);
    });

    it("throws for unknown binaries", () => {
        expect(() => resolveWorkspaceBin("raurus-missing-bin")).toThrow(
            'Could not find installed binary "raurus-missing-bin".'
        );
    });
});
