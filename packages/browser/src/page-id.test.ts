// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import { normalizeBrowserPageId } from "./page-id";

describe(normalizeBrowserPageId, () => {
    it("normalizes relative and trailing-slash pathnames", () => {
        expect(normalizeBrowserPageId("/")).toBe("/");
        expect(normalizeBrowserPageId("///")).toBe("/");
        expect(normalizeBrowserPageId("")).toBe("/");
        expect(normalizeBrowserPageId("about")).toBe("/about");
        expect(normalizeBrowserPageId("/about/")).toBe("/about");
        expect(normalizeBrowserPageId("/docs///")).toBe("/docs");
    });

    it("decodes URI components and tolerates malformed escapes", () => {
        expect(normalizeBrowserPageId("/hello%20world/")).toBe("/hello world");
        expect(normalizeBrowserPageId("/caf%C3%A9")).toBe("/café");
        expect(normalizeBrowserPageId("/bad%ZZ")).toBe("/bad%ZZ");
        expect(normalizeBrowserPageId("about%20us/")).toBe("/about us");
    });

    it("keeps non-root case, query, and hash segments unchanged", () => {
        expect(normalizeBrowserPageId("/About/")).toBe("/About");
        expect(normalizeBrowserPageId("/search?q=1#top")).toBe(
            "/search?q=1#top"
        );
    });
});
