// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import type { Raurus, RaurusPageSnapshotResult } from "@raurus/server";
import { createLocaleQualifiedRaurusPagePaths } from "@raurus/shared";
import { describe, expect, it } from "vite-plus/test";

import {
    createRaurusPathnameRequestHeaders,
    loadRaurusVinextSnapshot,
    loadRaurusVinextSnapshotResult,
    RAURUS_PATHNAME_HEADER,
    RaurusVinextSnapshotError,
} from "./server";

const fakeRaurus = (result: RaurusPageSnapshotResult) => {
    const calls: {
        url: string;
        cookie: string | null;
        origin: string;
        locale?: string;
    }[] = [];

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
                origin: new URL(request.url).origin,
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

    it("normalizes encoded, relative, and repeated paths while overriding an existing header", () => {
        const source = new Headers({
            [RAURUS_PATHNAME_HEADER]: "/stale",
            cookie: "session=abc",
        });

        const encoded = createRaurusPathnameRequestHeaders(
            "/hello%20world///",
            source
        );

        expect(encoded.get(RAURUS_PATHNAME_HEADER)).toBe("/hello world");
        expect(encoded.get("cookie")).toBe("session=abc");
        expect(source.get(RAURUS_PATHNAME_HEADER)).toBe("/stale");

        expect(
            createRaurusPathnameRequestHeaders("docs//").get(
                RAURUS_PATHNAME_HEADER
            )
        ).toBe("/docs");
        expect(
            createRaurusPathnameRequestHeaders("/bad%ZZ").get(
                RAURUS_PATHNAME_HEADER
            )
        ).toBe("/bad%ZZ");
        expect(
            createRaurusPathnameRequestHeaders("/", new Headers()).get(
                RAURUS_PATHNAME_HEADER
            )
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
            origin: "https://preview.example",
        });

        const result = await loadRaurusVinextSnapshotResult(raurus, {
            headers: inputHeaders,
            cookies: [{ name: "session", value: "token" }],
            origin: "https://preview.example",
        });

        expect({
            loaded,
            calls,
            result,
        }).toStrictEqual({
            loaded: snapshot,
            calls: [
                {
                    url: "/about",
                    cookie: "session=token",
                    origin: "https://preview.example",
                },
                {
                    url: "/about",
                    cookie: "session=token",
                    origin: "https://preview.example",
                },
            ],
            result: { snapshot, setCookies: ["session=fresh"] },
        });
    });

    it("resolves pathname from explicit input, middleware header, or invoke fallbacks", async () => {
        const snapshot = {
            pageId: "/",
            placeholders: [],
            canEdit: false,
            hasUnpublishedDraft: false,
        };

        const { raurus, calls } = fakeRaurus({
            ok: true,
            snapshot,
            setCookies: [],
        });

        await loadRaurusVinextSnapshotResult(raurus, {
            headers: new Headers({ [RAURUS_PATHNAME_HEADER]: "/about" }),
            pathname: "/explicit/",
        });
        await loadRaurusVinextSnapshotResult(raurus, {
            headers: new Headers({ "x-invoke-path": "/invoked/" }),
        });
        await loadRaurusVinextSnapshotResult(raurus, {
            headers: new Headers(),
        });

        expect(calls).toStrictEqual([
            { url: "/explicit", cookie: null, origin: "http://raurus.local" },
            { url: "/invoked", cookie: null, origin: "http://raurus.local" },
            { url: "/", cookie: null, origin: "http://raurus.local" },
        ]);
    });

    it("uses an empty cookie list as an explicit override over the cookie header", async () => {
        const { raurus, calls } = fakeRaurus({
            ok: true,
            snapshot: {
                pageId: "/about",
                placeholders: [],
                canEdit: false,
                hasUnpublishedDraft: false,
            },
            setCookies: [],
        });

        await loadRaurusVinextSnapshotResult(raurus, {
            headers: new Headers({
                [RAURUS_PATHNAME_HEADER]: "/about",
                cookie: "session=header",
            }),
            cookies: [],
        });

        expect(calls).toStrictEqual([
            { url: "/about", cookie: null, origin: "http://raurus.local" },
        ]);
    });

    it("forwards the cookie header when no cookie collection is provided", async () => {
        const { raurus, calls } = fakeRaurus({
            ok: true,
            snapshot: {
                pageId: "/",
                placeholders: [],
                canEdit: false,
                hasUnpublishedDraft: false,
            },
            setCookies: [],
        });

        await loadRaurusVinextSnapshotResult(raurus, {
            headers: new Headers({
                [RAURUS_PATHNAME_HEADER]: "/",
                cookie: "session=header",
            }),
        });

        expect(calls).toStrictEqual([
            {
                url: "/",
                cookie: "session=header",
                origin: "http://raurus.local",
            },
        ]);
    });

    it("resolves a custom Page path policy and locale before loading the snapshot", async () => {
        const snapshot = {
            pageId: "/de/about",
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

        const pagePaths = createLocaleQualifiedRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            defaultLocale: "en",
            localePrefix: "as-needed",
            rewrites: { "/ueber-uns": "/about" },
        });

        const loaded = await loadRaurusVinextSnapshot(raurus, {
            headers: new Headers({
                [RAURUS_PATHNAME_HEADER]: "/docs/de/ueber-uns/",
            }),
            locale: "de",
            origin: "https://preview.example",
            pagePaths,
        });

        expect(loaded).toStrictEqual(snapshot);
        expect(calls).toStrictEqual([
            {
                url: "/de/about",
                locale: "de",
                cookie: null,
                origin: "https://preview.example",
            },
        ]);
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
        ).rejects.toMatchObject({
            name: "RaurusVinextSnapshotError",
            status: 401,
            message: "Authentication required.",
        });
    });

    it("forwards forbidden snapshot errors", async () => {
        const { raurus } = fakeRaurus({
            ok: false,
            error: { status: 403, message: "Forbidden." },
        });

        const promise = loadRaurusVinextSnapshotResult(raurus, {
            headers: new Headers({ "x-invoke-path": "/secret/" }),
        });

        await expect(promise).rejects.toBeInstanceOf(RaurusVinextSnapshotError);
        await expect(promise).rejects.toMatchObject({
            status: 403,
            message: "Forbidden.",
        });
    });
});
