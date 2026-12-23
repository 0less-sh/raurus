import type { Raurus, RaurusPageSnapshotResult } from "@raurus/server";
import { describe, expect, it } from "vite-plus/test";

import { loadRaurusStartSnapshot } from "./server";

const fakeRaurus = (
    result: RaurusPageSnapshotResult
): {
    raurus: Raurus;
    calls: { url: string; cookie: string | null }[];
} => {
    const calls: { url: string; cookie: string | null }[] = [];
    return {
        calls,
        raurus: {
            fetch: async () => {
                await Promise.resolve();
                return new Response(null, { status: 204 });
            },
            getPageSnapshot: async (request, pageId) => {
                await Promise.resolve();
                calls.push({
                    url: pageId,
                    cookie: request.headers.get("cookie"),
                });
                return result;
            },
        },
    };
};

describe("tanstack-start adapter", () => {
    it("loads a snapshot from the supplied request and normalized pathname", async () => {
        const snapshot = {
            pageId: "/about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text" as const,
                    content: "Stored",
                },
            ],
            canEdit: false,
            hasUnpublishedDraft: false,
        };
        const { raurus, calls } = fakeRaurus({
            ok: true,
            snapshot,
            setCookies: [],
        });
        const loaded = await loadRaurusStartSnapshot(raurus, {
            request: new Request("https://example.com/about/", {
                headers: { cookie: "session=abc" },
            }),
            pathname: "/about/",
        });
        expect(loaded).toStrictEqual(snapshot);
        expect(calls).toStrictEqual([{ url: "/about", cookie: "session=abc" }]);
    });

    it("throws a status-carrying error when the snapshot is unauthorized", async () => {
        const { raurus } = fakeRaurus({
            ok: false,
            error: { status: 401, message: "Authentication required." },
        });
        await expect(
            loadRaurusStartSnapshot(raurus, {
                request: new Request("https://example.com/"),
                pathname: "/",
            })
        ).rejects.toMatchObject({ status: 401 });
    });
});
