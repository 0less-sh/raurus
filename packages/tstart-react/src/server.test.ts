// oxlint-disable vitest/prefer-import-in-mock -- mock returns a narrow test facade over the real peer module.
// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import type { Raurus, RaurusPageSnapshotResult } from "@raurus/server";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { loadRaurusStartSnapshot, RaurusStartSnapshotError } from "./server";

const startServer = vi.hoisted(() => ({
    appendResponseHeader: vi.fn<(name: string, value: string) => void>(),
    getRequest: vi.fn<() => Request>(),
    getRequestUrl: vi.fn<() => URL>(),
}));

vi.mock("@tanstack/react-start/server", () => startServer);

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

describe("tstart-react adapter", () => {
    beforeEach(() => {
        startServer.appendResponseHeader.mockReset();
        startServer.getRequest.mockReset();
        startServer.getRequestUrl.mockReset();
    });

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
        ).rejects.toMatchObject({
            name: "RaurusStartSnapshotError",
            status: 401,
            message: "Authentication required.",
        });
    });

    it("forwards forbidden errors with their status and name", async () => {
        const { raurus, calls } = fakeRaurus({
            ok: false,
            error: { status: 403, message: "Forbidden." },
        });

        await expect(
            loadRaurusStartSnapshot(raurus, {
                request: new Request("https://example.com/secret"),
                pathname: "/secret/",
            })
        ).rejects.toBeInstanceOf(RaurusStartSnapshotError);
        await expect(
            loadRaurusStartSnapshot(raurus, {
                request: new Request("https://example.com/secret"),
                pathname: "/secret/",
            })
        ).rejects.toMatchObject({ status: 403, message: "Forbidden." });
        expect(calls).toStrictEqual([
            { url: "/secret", cookie: null },
            { url: "/secret", cookie: null },
        ]);
    });

    it("uses the active Start request when no request or pathname is supplied", async () => {
        const snapshot = {
            pageId: "/docs/intro",
            placeholders: [],
            canEdit: false,
            hasUnpublishedDraft: false,
        };

        const { raurus, calls } = fakeRaurus({
            ok: true,
            snapshot,
            setCookies: [],
        });

        startServer.getRequest.mockReturnValue(
            new Request("https://example.com/docs/intro/", {
                headers: { cookie: "session=active" },
            })
        );
        startServer.getRequestUrl.mockReturnValue(
            new URL("https://example.com/docs/intro/?tab=1")
        );

        await expect(loadRaurusStartSnapshot(raurus)).resolves.toStrictEqual(
            snapshot
        );
        expect(calls).toStrictEqual([
            { url: "/docs/intro", cookie: "session=active" },
        ]);
    });

    it("combines a supplied request with the active request pathname", async () => {
        const { raurus, calls } = fakeRaurus({
            ok: true,
            snapshot: {
                pageId: "/active",
                placeholders: [],
                canEdit: false,
                hasUnpublishedDraft: false,
            },
            setCookies: [],
        });

        startServer.getRequestUrl.mockReturnValue(
            new URL("https://example.com/active/")
        );
        await loadRaurusStartSnapshot(raurus, {
            request: new Request("https://example.com/expl", {
                headers: { cookie: "session=supplied" },
            }),
        });

        expect(calls).toStrictEqual([
            { url: "/active", cookie: "session=supplied" },
        ]);
    });

    it("forwards every session Set-Cookie header", async () => {
        const { raurus } = fakeRaurus({
            ok: true,
            snapshot: {
                pageId: "/",
                placeholders: [],
                canEdit: true,
                hasUnpublishedDraft: false,
            },
            setCookies: ["session=one; Path=/", "session=two; Path=/"],
        });

        await loadRaurusStartSnapshot(raurus, {
            request: new Request("https://example.com/"),
            pathname: "/",
        });

        expect(startServer.appendResponseHeader.mock.calls).toStrictEqual([
            ["set-cookie", "session=one; Path=/"],
            ["set-cookie", "session=two; Path=/"],
        ]);
    });
});
