import type { Raurus, RaurusPageSnapshotResult } from "@raurus/server";
import { describe, expect, it } from "vite-plus/test";

import {
    createRaurusPathnameRequestHeaders,
    loadRaurusVinextSnapshot,
    loadRaurusVinextSnapshotResult,
    RAURUS_PATHNAME_HEADER,
} from "./server";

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

describe("vinext adapter", () => {
    it("sets a normalized pathname header while preserving request headers", () => {
        const headers = createRaurusPathnameRequestHeaders("/about/", {
            cookie: "session=abc",
        });
        expect(headers.get("cookie")).toBe("session=abc");
        expect(headers.get(RAURUS_PATHNAME_HEADER)).toBe("/about");
        expect(
            createRaurusPathnameRequestHeaders("/").get(RAURUS_PATHNAME_HEADER)
        ).toBe("/");
    });

    it("loads a snapshot using the middleware pathname and forwarded cookies", async () => {
        const snapshot = {
            pageId: "/about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text" as const,
                    content: "Stored",
                },
            ],
            canEdit: true,
            hasUnpublishedDraft: false,
        };
        const { raurus, calls } = fakeRaurus({
            ok: true,
            snapshot,
            setCookies: ["session=fresh"],
        });
        const inputHeaders = new Headers({
            [RAURUS_PATHNAME_HEADER]: "/about/",
            cookie: "fallback=1",
        });
        const loaded = await loadRaurusVinextSnapshot(raurus, {
            headers: inputHeaders,
            cookies: [{ name: "session", value: "token" }],
        });
        const result = await loadRaurusVinextSnapshotResult(raurus, {
            headers: inputHeaders,
            cookies: [{ name: "session", value: "token" }],
        });
        expect({
            loaded,
            calls,
            result,
        }).toStrictEqual({
            loaded: snapshot,
            calls: [
                { url: "/about", cookie: "session=token" },
                { url: "/about", cookie: "session=token" },
            ],
            result: { snapshot, setCookies: ["session=fresh"] },
        });
    });

    it("throws a status-carrying error when the snapshot is unauthorized", async () => {
        const { raurus } = fakeRaurus({
            ok: false,
            error: { status: 401, message: "Authentication required." },
        });
        await expect(
            loadRaurusVinextSnapshot(raurus, {
                headers: new Headers({ [RAURUS_PATHNAME_HEADER]: "/" }),
            })
        ).rejects.toMatchObject({ status: 401 });
    });
});
