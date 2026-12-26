// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import { normalizePageId } from "./page-id";

describe(normalizePageId, () => {
    it("normalizes relative, root, and trailing-slash pathnames", () => {
        expect(normalizePageId("/")).toBe("/");
        expect(normalizePageId("")).toBe("/");
        expect(normalizePageId("///")).toBe("/");
        expect(normalizePageId("about")).toBe("/about");
        expect(normalizePageId("/about/")).toBe("/about");
        expect(normalizePageId("/docs///")).toBe("/docs");
    });

    it("decodes URI components and tolerates malformed escapes", () => {
        expect(normalizePageId("/hello%20world/")).toBe("/hello world");
        expect(normalizePageId("/caf%C3%A9")).toBe("/café");
        expect(normalizePageId("/bad%ZZ")).toBe("/bad%ZZ");
    });

    it("preserves case, queries, and hashes in the input pathname", () => {
        expect(normalizePageId("/About/")).toBe("/About");
        expect(normalizePageId("/search?q=1#top")).toBe("/search?q=1#top");
    });
});
