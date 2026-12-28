// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import {
    createLocalAssetUrl,
    LOCAL_ASSET_URL_PREFIX,
    parseLocalAssetUrl,
} from "./local-asset-url";

describe("local asset URLs", () => {
    it("builds and parses valid local asset references", () => {
        expect(LOCAL_ASSET_URL_PREFIX).toBe("local-asset:");

        for (const id of [
            "a",
            "asset-1",
            "asset_1",
            "A9_-z",
            "a".repeat(128),
        ]) {
            const url = createLocalAssetUrl(id);

            expect(url).toBe(`local-asset:${id}`);
            expect(parseLocalAssetUrl(url)).toBe(id);
        }
    });

    it("rejects invalid or foreign asset references", () => {
        for (const url of [
            "",
            "https://cdn.example/image.png",
            "blob:https://example.com/id",
            "local-asset:",
            "local-asset:-leading",
            "local-asset:_leading",
            "local-asset:has space",
            "local-asset:has/slash",
            "local-asset:has.dot",
            `local-asset:${"a".repeat(129)}`,
        ]) {
            expect(parseLocalAssetUrl(url)).toBeNull();
        }
    });
});
