// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import { normalizeLocalPageId } from "./page-id";

describe(normalizeLocalPageId, () => {
    it("normalizes relative and trailing-slash pathnames", () => {
        expect(normalizeLocalPageId("/")).toBe("/");
        expect(normalizeLocalPageId("///")).toBe("/");
        expect(normalizeLocalPageId("")).toBe("/");
        expect(normalizeLocalPageId("about")).toBe("/about");
        expect(normalizeLocalPageId("/about/")).toBe("/about");
        expect(normalizeLocalPageId("/docs///")).toBe("/docs");
    });

    it("decodes URI components and tolerates malformed escapes", () => {
        expect(normalizeLocalPageId("/hello%20world/")).toBe("/hello world");
        expect(normalizeLocalPageId("/caf%C3%A9")).toBe("/café");
        expect(normalizeLocalPageId("/bad%ZZ")).toBe("/bad%ZZ");
        expect(normalizeLocalPageId("about%20us/")).toBe("/about us");
    });

    it("keeps non-root case, query, and hash segments unchanged", () => {
        expect(normalizeLocalPageId("/About/")).toBe("/About");
        expect(normalizeLocalPageId("/search?q=1#top")).toBe("/search?q=1#top");
    });
});
