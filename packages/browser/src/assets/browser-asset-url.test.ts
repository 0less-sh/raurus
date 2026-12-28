// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import {
    createBrowserAssetUrl,
    BROWSER_ASSET_URL_PREFIX,
    parseBrowserAssetUrl,
} from "./browser-asset-url";

describe("browser asset URLs", () => {
    it("builds and parses valid browser asset references", () => {
        expect(BROWSER_ASSET_URL_PREFIX).toBe("browser-asset:");

        for (const id of [
            "a",
            "asset-1",
            "asset_1",
            "A9_-z",
            "a".repeat(128),
        ]) {
            const url = createBrowserAssetUrl(id);

            expect(url).toBe(`browser-asset:${id}`);
            expect(parseBrowserAssetUrl(url)).toBe(id);
        }
    });

    it("rejects invalid or foreign asset references", () => {
        for (const url of [
            "",
            "https://cdn.example/image.png",
            "blob:https://example.com/id",
            "browser-asset:",
            "browser-asset:-leading",
            "browser-asset:_leading",
            "browser-asset:has space",
            "browser-asset:has/slash",
            "browser-asset:has.dot",
            `browser-asset:${"a".repeat(129)}`,
        ]) {
            expect(parseBrowserAssetUrl(url)).toBeNull();
        }
    });
});
