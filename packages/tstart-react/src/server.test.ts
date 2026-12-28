// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import type { Raurus, RaurusPageSnapshotResult } from "@raurus/server";
import { createSharedLocaleRaurusPagePaths } from "@raurus/shared";
import {
    createServerEntry,
    getResponseHeaders,
} from "@tanstack/react-start/server";
import { describe, expect, it } from "vite-plus/test";

import { loadRaurusStartSnapshot, RaurusStartSnapshotError } from "./server";

const fakeRaurus = (result: RaurusPageSnapshotResult) => {
    const calls: { url: string; cookie: string | null; locale?: string }[] = [];

    const raurus: Raurus = {
        fetch: async () => {
            await Promise.resolve();

            return new Response(null, { status: 204 });
        },
        getPageSnapshot: async (request, pageId, options) => {
            await Promise.resolve();

            const call = {
                url: pageId,
                cookie: request.headers.get("cookie"),
            };

            calls.push(
                options?.locale === undefined
                    ? call
                    : { ...call, locale: options.locale }
            );

            return result;
        },
    };

    return { calls, raurus };
};

const runInStartRequest = async <T>(
    request: Request,
    run: () => Promise<T>
) => {
    const { promise, reject, resolve } = Promise.withResolvers<T>();

    const entry = createServerEntry({
        fetch: async () => {
            try {
                resolve(await run());
            } catch (error: unknown) {
                reject(error);
            }

            return new Response(null, { status: 204 });
        },
    });

    await entry.fetch(request);

    return await promise;
};

describe("tstart-react adapter", () => {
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

    it("resolves shared-locale Page paths and forwards the resolved locale", async () => {
        const snapshot = {
            pageId: "/about",
            placeholders: [],
            canEdit: false,
            hasUnpublishedDraft: false,
            locale: "de",
        };

        const { raurus, calls } = fakeRaurus({
            ok: true,
            snapshot,
            setCookies: [],
        });

        const pagePaths = createSharedLocaleRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            localePrefix: "always",
        });

        const loaded = await loadRaurusStartSnapshot(raurus, {
            request: new Request("https://example.com/docs/de/about/"),
            pathname: "/docs/de/about/",
            locale: "de",
            pagePaths,
        });

        expect(loaded).toStrictEqual(snapshot);
        expect(calls).toStrictEqual([
            {
                url: "/about",
                locale: "de",
                cookie: null,
            },
        ]);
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

        const activeRequest = new Request("https://example.com/docs/intro/", {
            headers: { cookie: "session=active" },
        });

        const loaded = await runInStartRequest(
            activeRequest,
            async () => await loadRaurusStartSnapshot(raurus)
        );

        expect(loaded).toStrictEqual(snapshot);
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

        const activeRequest = new Request("https://example.com/active/");
        await runInStartRequest(
            activeRequest,
            async () =>
                await loadRaurusStartSnapshot(raurus, {
                    request: new Request("https://example.com/expl", {
                        headers: { cookie: "session=supplied" },
                    }),
                })
        );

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
            setCookies: ["session=one; Path=/", "session=two; Path=/login"],
        });

        const activeRequest = new Request("https://example.com/");
        let forwardedCookies: string[] = [];

        const entry = createServerEntry({
            fetch: async () => {
                await loadRaurusStartSnapshot(raurus, {
                    request: new Request("https://example.com/"),
                    pathname: "/",
                });
                forwardedCookies = getResponseHeaders().getSetCookie();

                return new Response(null, { status: 204 });
            },
        });

        await entry.fetch(activeRequest);

        expect(forwardedCookies).toStrictEqual([
            "session=one; Path=/",
            "session=two; Path=/login",
        ]);
    });
});
