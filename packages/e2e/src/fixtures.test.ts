// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { E2E_FIXTURES, e2eFixturePath } from "./assets.fixture";

describe("E2E fixture assets", () => {
    it("resolves every declared fixture to an existing file", () => {
        for (const name of E2E_FIXTURES) {
            const content = readFileSync(e2eFixturePath(name));

            expect(content.byteLength).toBeGreaterThan(0);
        }
    });

    it("provides valid PNG uploads with distinct bytes", () => {
        const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
        const cover = readFileSync(e2eFixturePath("cover.png"));
        const replacement = readFileSync(e2eFixturePath("replacement.png"));

        expect(cover.subarray(0, 8).equals(pngSignature)).toBeTruthy();
        expect(replacement.subarray(0, 8).equals(pngSignature)).toBeTruthy();
        expect(cover.equals(replacement)).toBeFalsy();
    });

    it("provides a disallowed image type fixture", () => {
        expect(
            readFileSync(e2eFixturePath("disallowed.svg"), "utf-8")
        ).toContain("<svg");
    });
});
