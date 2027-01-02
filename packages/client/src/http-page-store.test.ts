// oxlint-disable vitest/prefer-to-be-falsy -- asserts explicit session capability values.
// oxlint-disable vitest/prefer-to-be-truthy -- asserts explicit session capability values.
// oxlint-disable eslint/no-script-url -- validates rejection of unsafe URL schemes.
import { describe, expect, it } from "vite-plus/test";

import {
    createHttpPageStore,
    DEFAULT_ADMIN_PATH,
    DEFAULT_API_PATH,
    PageAuthorizationError,
} from "./index";
import { isString } from "./type-guards";

const requestUrl = (input: RequestInfo | URL) => {
    if (isString(input)) {
        return input;
    }

    if (input instanceof URL) {
        return input.href;
    }

    return input.url;
};

describe(createHttpPageStore, () => {
    it("loads Published Placeholders and owner capability", async () => {
        const store = createHttpPageStore({
            pageId: "/about",
            fetcher: async (input) => {
                await Promise.resolve();

                const url = requestUrl(input);

                if (url === `${DEFAULT_API_PATH}/pages/%2Fabout`) {
                    return Response.json({
                        pageId: "/about",
                        placeholders: [
                            {
                                placeholder_id: "hero",
                                type: "text",
                                content: "Published",
                            },
                        ],
                    });
                }

                if (url === `${DEFAULT_ADMIN_PATH}/session`) {
                    return Response.json({ canEdit: true });
                }

                return new Response(null, { status: 404 });
            },
        });

        await expect(store.loadPublished()).resolves.toStrictEqual({
            canEdit: true,
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published",
                },
            ],
        });
    });

    it("loads drafts, writes placeholders, and publishes", async () => {
        const requests: string[] = [];

        const store = createHttpPageStore({
            pageId: "/about",
            fetcher: async (input, init) => {
                await Promise.resolve();

                const url = requestUrl(input);

                requests.push(`${init?.method ?? "GET"} ${url}`);

                if (url === `${DEFAULT_API_PATH}/pages/%2Fabout/draft`) {
                    return Response.json({
                        pageId: "/about",
                        placeholders: [
                            {
                                placeholder_id: "hero",
                                type: "link",
                                link: "/docs",
                                text: "Docs",
                            },
                        ],
                    });
                }

                if (
                    url ===
                    `${DEFAULT_API_PATH}/pages/%2Fabout/placeholders/hero`
                ) {
                    return Response.json(init?.body ?? null);
                }

                if (url === `${DEFAULT_API_PATH}/pages/%2Fabout/publish`) {
                    return Response.json({
                        published: true,
                        placeholders: [
                            {
                                placeholder_id: "hero",
                                type: "text",
                                content: "Published",
                            },
                        ],
                    });
                }

                return new Response(null, { status: 404 });
            },
        });

        await expect(store.loadDraft()).resolves.toStrictEqual([
            {
                placeholder_id: "hero",
                type: "link",
                link: "/docs",
                text: "Docs",
            },
        ]);

        await store.savePlaceholder({
            placeholder_id: "hero",
            type: "text",
            content: "Draft",
        });

        await expect(store.publish()).resolves.toStrictEqual({
            published: true,
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published",
                },
            ],
        });
        expect(requests).toStrictEqual([
            "GET /_raurus/api/pages/%2Fabout/draft",
            "PUT /_raurus/api/pages/%2Fabout/placeholders/hero",
            "POST /_raurus/api/pages/%2Fabout/publish",
        ]);
    });

    it("surfaces authorization errors and session checks", async () => {
        const store = createHttpPageStore({
            pageId: "/about",
            fetcher: async (input) =>
                requestUrl(input).endsWith("/session")
                    ? await Promise.resolve(
                          Response.json({ canEdit: false }, { status: 200 })
                      )
                    : await Promise.resolve(
                          Response.json(
                              { error: { message: "Session expired." } },
                              { status: 401 }
                          )
                      ),
        });

        await expect(
            store.savePlaceholder({
                placeholder_id: "hero",
                type: "text",
                content: "Draft",
            })
        ).rejects.toBeInstanceOf(PageAuthorizationError);
        await expect(
            store.uploadImage(new File(["x"], "cover.png"), {
                placeholderId: "hero",
            })
        ).rejects.toBeInstanceOf(PageAuthorizationError);
        await expect(store.checkSession()).resolves.toBe(false);
    });

    it("performs the upload protocol and validates stored payloads", async () => {
        const uploads: { method: string | undefined; body: unknown }[] = [];

        const store = createHttpPageStore({
            pageId: "/bad",
            fetcher: async (input, init) => {
                await Promise.resolve();
                const url = requestUrl(input);

                if (url === `${DEFAULT_API_PATH}/assets`) {
                    return Response.json(
                        {
                            asset: { id: "asset-1" },
                            upload: {
                                method: "PUT",
                                url: "https://upload.example/asset-1",
                                headers: { "content-type": "image/png" },
                            },
                        },
                        { status: 201 }
                    );
                }

                if (url === "https://upload.example/asset-1") {
                    uploads.push({ method: init?.method, body: init?.body });

                    return new Response(null, { status: 200 });
                }

                if (url === `${DEFAULT_API_PATH}/assets/asset-1/complete`) {
                    return Response.json({
                        asset: { url: "/_raurus/api/assets/asset-1" },
                    });
                }

                if (url === `${DEFAULT_API_PATH}/pages/%2Fbad`) {
                    return Response.json({
                        pageId: "/bad",
                        placeholders: [
                            {
                                placeholder_id: "cover",
                                type: "image",
                                url: "javascript:alert(1)",
                                alt: "Unsafe",
                            },
                        ],
                    });
                }

                if (url === `${DEFAULT_ADMIN_PATH}/session`) {
                    return new Response(null, { status: 401 });
                }

                return new Response(null, { status: 404 });
            },
        });

        await expect(
            store.uploadImage(
                new File(["x"], "cover.png", { type: "image/png" }),
                { placeholderId: "cover" }
            )
        ).resolves.toBe("/_raurus/api/assets/asset-1");
        expect(uploads).toHaveLength(1);
        expect(uploads[0]?.method).toBe("PUT");
        expect(uploads[0]?.body).toBeInstanceOf(File);
        await expect(store.loadPublished()).rejects.toThrow(
            "A stored Placeholder is not valid."
        );
    });

    it("rejects malformed responses and supports custom paths", async () => {
        const store = createHttpPageStore({
            pageId: "/",
            apiPath: "/custom/api/",
            adminPath: "/custom/",
            fetcher: async (input) => {
                await Promise.resolve();
                const url = requestUrl(input);

                if (url === "/custom/api/pages/%2F") {
                    return Response.json({ placeholders: "bad" });
                }

                if (url === "/custom/session") {
                    return Response.json({ canEdit: true });
                }

                return new Response(null, { status: 404 });
            },
        });

        await expect(store.loadPublished()).rejects.toThrow(
            "The page response is not valid."
        );
        await expect(store.checkSession()).resolves.toBe(true);
    });
});
