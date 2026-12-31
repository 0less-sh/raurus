import { describe, expect, it } from "vite-plus/test";

import type { AuthorizeInput } from "./authorization";
import { createMemoryRepository } from "./database/memory";
import { createRaurusServer } from "./server";
import type {
    ObjectStorage,
    UploadHandlingStorage,
    UploadRequestOptions,
} from "./storage/types";
import { isRecord, isString } from "./type-guards";
import type { JsonObject } from "./type-guards";

class MemoryStorage implements ObjectStorage {
    readonly objects = new Map<
        string,
        { data: Uint8Array<ArrayBuffer>; contentType: string; etag: string }
    >();
    readonly deleted: string[] = [];
    readonly uploads: {
        key: string;
        contentType: string;
        expiresIn: number;
        uploadPath?: string;
    }[] = [];
    failUpload = false;
    publicUrl?: (key: string) => string | null;

    async createUploadUrl(input: {
        key: string;
        contentType: string;
        expiresIn: number;
        uploadPath?: string;
    }) {
        await Promise.resolve();

        if (this.failUpload) {
            throw new Error("storage unavailable");
        }

        const upload = {
            key: input.key,
            contentType: input.contentType,
            expiresIn: input.expiresIn,
        };

        if (input.uploadPath === undefined) {
            this.uploads.push(upload);
        } else {
            this.uploads.push({ ...upload, uploadPath: input.uploadPath });
        }

        return {
            method: "PUT" as const,
            url: `https://storage.test/${input.key}?signature=test`,
            headers: { "Content-Type": input.contentType },
            expiresAt: new Date(
                Date.now() + input.expiresIn * 1000
            ).toISOString(),
        };
    }

    async headObject(key: string) {
        await Promise.resolve();
        const object = this.objects.get(key);

        return object === undefined ? null : { size: object.data.byteLength };
    }

    async getObject(key: string) {
        await Promise.resolve();
        const object = this.objects.get(key);

        if (object === undefined) {
            return null;
        }

        return {
            body: new Response(new Blob([object.data])).body,
            contentType: object.contentType,
            contentLength: object.data.byteLength,
            etag: object.etag,
        };
    }

    async deleteObject(key: string) {
        await Promise.resolve();
        this.deleted.push(key);
        this.objects.delete(key);
    }

    put(key: string, data: Uint8Array<ArrayBuffer>, contentType = "image/png") {
        this.objects.set(key, { data, contentType, etag: `"${key}"` });
    }

    lastKey() {
        const upload = this.uploads.at(-1);

        if (upload === undefined) {
            throw new Error("No upload recorded");
        }

        return upload.key;
    }
}

const setup = (
    overrides: Partial<Parameters<typeof createRaurusServer>[0]> = {}
) => {
    const storage = new MemoryStorage();
    const database = createMemoryRepository();

    const server = createRaurusServer({
        storage,
        database,
        allowAnonymousWrites: true,
        ...overrides,
    });

    return { storage, database, server };
};

const jsonRequest = (url: string, init: { method: string; body?: unknown }) => {
    const requestInit: RequestInit = {
        method: init.method,
        headers: { "content-type": "application/json" },
    };

    if (init.body !== undefined) {
        requestInit.body = JSON.stringify(init.body);
    }

    return new Request(url, requestInit);
};

const request = (path: string, init?: RequestInit) =>
    new Request(`https://example.com${path}`, init);

const pngBytes = new Uint8Array([1, 2, 3, 4]);

const readObject = async (response: Response) => {
    const body: unknown = await response.json();

    if (!isRecord(body)) {
        throw new Error("Expected JSON object");
    }

    return body;
};

const assetIdOf = (body: JsonObject) => {
    const { asset } = body;

    if (!isRecord(asset) || !isString(asset["id"])) {
        throw new Error("Expected asset id");
    }

    return asset["id"];
};

const pagePath = (pageId: string) =>
    `/_raurus/api/pages/${encodeURIComponent(pageId)}`;

const saveText = (pageId: string, placeholderId: string, content: string) =>
    jsonRequest(
        `https://example.com${pagePath(pageId)}/placeholders/${placeholderId}`,
        {
            method: "PUT",
            body: { placeholder_id: placeholderId, type: "text", content },
        }
    );

describe("createRaurusServer placeholders", () => {
    it("honors configured path and rejects outside paths", async () => {
        const { server } = setup({ path: "/custom/editor/" });

        const outside = await server.fetch(request("/_raurus/api/pages/home"));

        expect(outside.status).toBe(404);

        const empty = await server.fetch(request("/custom/editor/pages/home"));

        expect(empty.status).toBe(200);
        await expect(empty.json()).resolves.toStrictEqual({
            pageId: "home",
            placeholders: [],
        });
    });

    it("saves and loads placeholders with slash page ids", async () => {
        const { server } = setup();

        const saved = await server.fetch(
            saveText("about/team", "hero", "Welcome")
        );

        expect(saved.status).toBe(200);

        const draft = await server.fetch(
            request(`${pagePath("about/team")}/draft`)
        );

        expect(draft.status).toBe(200);
        await expect(draft.json()).resolves.toStrictEqual({
            pageId: "about/team",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Welcome",
                },
            ],
        });

        const published = await server.fetch(
            request(`${pagePath("about/team")}/publish`, { method: "POST" })
        );

        expect(published.status).toBe(200);

        const loaded = await server.fetch(request(pagePath("about/team")));
        const loadedBody: unknown = JSON.parse(await loaded.text());

        expect({
            status: loaded.status,
            body: loadedBody,
        }).toStrictEqual({
            status: 200,
            body: {
                pageId: "about/team",
                placeholders: [
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "Welcome",
                    },
                ],
            },
        });
    });

    it("treats publish as a no-op when the draft equals the published page or both are empty", async () => {
        const { server, database } = setup();

        const empty = await server.fetch(
            request(`${pagePath("home")}/publish`, { method: "POST" })
        );

        const emptyBody: unknown = await empty.json();
        const storedBefore = await database.getPublishedPage("home");

        await server.fetch(saveText("home", "hero", "Hello"));

        const first = await server.fetch(
            request(`${pagePath("home")}/publish`, { method: "POST" })
        );

        const firstBody = await readObject(first);
        const { publishedAt: firstPublishedAt, ...firstRest } = firstBody;

        const repeat = await server.fetch(
            request(`${pagePath("home")}/publish`, { method: "POST" })
        );

        const repeatBody = await readObject(repeat);
        const { publishedAt: repeatPublishedAt, ...repeatRest } = repeatBody;
        const storedAfterRepeat = await database.getPublishedPage("home");

        await server.fetch(saveText("home", "hero", "Updated"));

        const next = await server.fetch(
            request(`${pagePath("home")}/publish`, { method: "POST" })
        );

        const nextBody = await readObject(next);
        const { publishedAt: nextPublishedAt, ...nextRest } = nextBody;
        const storedAfterNext = await database.getPublishedPage("home");

        expect({
            empty: { status: empty.status, body: emptyBody },
            storedBefore,
            first: firstRest,
            firstPublishedAtType: isString(firstPublishedAt)
                ? "string"
                : "other",
            repeat: repeatRest,
            repeatSamePublishedAt: repeatPublishedAt === firstPublishedAt,
            storedAfterRepeat: {
                revision: storedAfterRepeat?.revision,
                publishedAt: storedAfterRepeat?.publishedAt,
            },
            next: nextRest,
            nextPublishedAtType: isString(nextPublishedAt) ? "string" : "other",
            storedAfterNext: {
                revision: storedAfterNext?.revision,
                publishedAt: storedAfterNext?.publishedAt,
            },
        }).toStrictEqual({
            empty: {
                status: 200,
                body: {
                    pageId: "home",
                    placeholders: [],
                    revision: 0,
                    publishedAt: null,
                    published: false,
                },
            },
            storedBefore: null,
            first: {
                pageId: "home",
                placeholders: [
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "Hello",
                    },
                ],
                revision: 1,
                published: true,
            },
            firstPublishedAtType: "string",
            repeat: {
                pageId: "home",
                placeholders: [
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "Hello",
                    },
                ],
                revision: 1,
                published: false,
            },
            repeatSamePublishedAt: true,
            storedAfterRepeat: {
                revision: 1,
                publishedAt: firstPublishedAt,
            },
            next: {
                pageId: "home",
                placeholders: [
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "Updated",
                    },
                ],
                revision: 2,
                published: true,
            },
            nextPublishedAtType: "string",
            storedAfterNext: {
                revision: 2,
                publishedAt: nextPublishedAt,
            },
        });
    });

    it("treats a no-op publish as unchanged before rejecting stale asset references", async () => {
        const { server, database } = setup();
        const now = new Date().toISOString();
        await database.saveAsset({
            id: "asset-1",
            objectKey: "assets/asset-1.png",
            status: "ready",
            contentType: "image/png",
            size: 4,
            filename: "cover.png",
            pageId: "home",
            placeholderId: "cover",
            url: "/_raurus/api/assets/asset-1",
            createdAt: now,
            updatedAt: now,
        });

        const image = await server.fetch(
            jsonRequest(
                `https://example.com${pagePath("home")}/placeholders/cover`,
                {
                    method: "PUT",
                    body: {
                        placeholder_id: "cover",
                        type: "image",
                        url: "/_raurus/api/assets/asset-1",
                        alt: "Cover",
                    },
                }
            )
        );

        expect(image.status).toBe(200);

        const first = await server.fetch(
            request(`${pagePath("home")}/publish`, { method: "POST" })
        );

        expect(first.status).toBe(200);

        await database.deleteAsset("asset-1");

        const repeat = await server.fetch(
            request(`${pagePath("home")}/publish`, { method: "POST" })
        );

        const repeatBody = await readObject(repeat);

        await server.fetch(saveText("home", "hero", "Changed"));

        const changed = await server.fetch(
            request(`${pagePath("home")}/publish`, { method: "POST" })
        );

        const changedBody = await readObject(changed);

        expect({
            repeatStatus: repeat.status,
            repeatPublished: repeatBody["published"],
            repeatRevision: repeatBody["revision"],
            changedStatus: changed.status,
            changedError: changedBody["error"],
        }).toStrictEqual({
            repeatStatus: 200,
            repeatPublished: false,
            repeatRevision: 1,
            changedStatus: 400,
            changedError: {
                code: "BAD_REQUEST",
                message: "Draft references an asset that is not ready.",
            },
        });
    });

    it("keeps drafts private until publish", async () => {
        const { server } = setup();

        const saved = await server.fetch(
            saveText("about", "hero", "Draft title")
        );

        expect(saved.status).toBe(200);

        const published = await server.fetch(request(pagePath("about")));

        await expect(published.json()).resolves.toStrictEqual({
            pageId: "about",
            placeholders: [],
        });

        const draft = await server.fetch(request(`${pagePath("about")}/draft`));

        await expect(draft.json()).resolves.toStrictEqual({
            pageId: "about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Draft title",
                },
            ],
        });

        const publish = await server.fetch(
            request(`${pagePath("about")}/publish`, { method: "POST" })
        );

        expect(publish.status).toBe(200);

        const publishedAfter = await server.fetch(request(pagePath("about")));

        await expect(publishedAfter.json()).resolves.toStrictEqual({
            pageId: "about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Draft title",
                },
            ],
        });
    });

    it("rejects unsafe placeholder URLs", async () => {
        const { server } = setup();

        const response = await server.fetch(
            jsonRequest(
                `https://example.com${pagePath("about")}/placeholders/link`,
                {
                    method: "PUT",
                    body: {
                        placeholder_id: "link",
                        type: "link",
                        text: "bad",
                        link: ["java", "script:alert(1)"].join(""),
                    },
                }
            )
        );

        expect(response.status).toBe(400);
    });

    it("rejects mismatched ids and invalid data", async () => {
        const { server } = setup();

        const mismatch = await server.fetch(
            jsonRequest(
                `https://example.com${pagePath("home")}/placeholders/a`,
                {
                    method: "PUT",
                    body: { placeholder_id: "b", type: "text", content: "x" },
                }
            )
        );

        expect(mismatch.status).toBe(400);

        const invalid = await server.fetch(
            jsonRequest(
                `https://example.com${pagePath("home")}/placeholders/a`,
                {
                    method: "PUT",
                    body: { placeholder_id: "a", type: "text" },
                }
            )
        );

        expect(invalid.status).toBe(400);
    });

    it("enforces configured body size", async () => {
        const { server } = setup({ maxBodyBytes: 50 });

        const response = await server.fetch(
            saveText("home", "hero", "x".repeat(100))
        );

        expect(response.status).toBe(413);
    });
});

describe("createRaurusServer assets", () => {
    it("runs the presigned upload lifecycle with proxy delivery", async () => {
        const { server, storage } = setup();

        const created = await server.fetch(
            jsonRequest("https://example.com/_raurus/api/assets", {
                method: "POST",
                body: {
                    filename: "hero.png",
                    contentType: "image/png",
                    size: 4,
                    pageId: "home",
                    placeholderId: "hero",
                },
            })
        );

        expect(created.status).toBe(201);

        const createdBody = await readObject(created);

        expect(createdBody["asset"]).toMatchObject({
            status: "pending",
            contentType: "image/png",
            filename: "hero.png",
            pageId: "home",
            placeholderId: "hero",
            url: null,
        });

        const assetId = assetIdOf(createdBody);
        const objectKey = storage.lastKey();
        storage.put(objectKey, pngBytes);

        const completed = await server.fetch(
            request(`/_raurus/api/assets/${assetId}/complete`, {
                method: "POST",
            })
        );

        await expect(completed.json()).resolves.toMatchObject({
            asset: {
                id: assetId,
                status: "ready",
                size: 4,
                url: `/_raurus/api/assets/${assetId}`,
            },
        });

        const fetched = await server.fetch(
            request(`/_raurus/api/assets/${assetId}`)
        );

        expect(fetched.headers.get("content-type")).toBe("image/png");
        await expect(fetched.arrayBuffer()).resolves.toHaveProperty(
            "byteLength",
            4
        );
    });

    it("requires the uploaded object before completion", async () => {
        const { server } = setup();

        const created = await server.fetch(
            jsonRequest("https://example.com/_raurus/api/assets", {
                method: "POST",
                body: { filename: "a.png", contentType: "image/png" },
            })
        );

        const createdBody = await readObject(created);
        const assetId = assetIdOf(createdBody);

        const response = await server.fetch(
            request(`/_raurus/api/assets/${assetId}/complete`, {
                method: "POST",
            })
        );

        expect(response.status).toBe(409);
    });

    it("rejects disallowed content types and oversized declarations", async () => {
        const { server } = setup();

        const svg = await server.fetch(
            jsonRequest("https://example.com/_raurus/api/assets", {
                method: "POST",
                body: { filename: "x.svg", contentType: "image/svg+xml" },
            })
        );

        expect(svg.status).toBe(415);

        const tooBig = await server.fetch(
            jsonRequest("https://example.com/_raurus/api/assets", {
                method: "POST",
                body: {
                    filename: "big.png",
                    contentType: "image/png",
                    size: 1024 * 1024 * 1024,
                },
            })
        );

        expect(tooBig.status).toBe(413);
    });

    it("uses a public URL and redirects when storage exposes one", async () => {
        const { server, storage } = setup();
        storage.publicUrl = (key: string) => `https://cdn.test/${key}`;

        const created = await server.fetch(
            jsonRequest("https://example.com/_raurus/api/assets", {
                method: "POST",
                body: { filename: "a.webp", contentType: "image/webp" },
            })
        );

        const createdBody = await readObject(created);
        const assetId = assetIdOf(createdBody);
        storage.put(storage.lastKey(), pngBytes, "image/webp");

        const completed = await server.fetch(
            request(`/_raurus/api/assets/${assetId}/complete`, {
                method: "POST",
            })
        );

        const completedBody = await readObject(completed);
        const { asset } = completedBody;

        if (!isRecord(asset)) {
            throw new Error("Expected asset");
        }

        expect(asset["url"]).toBe(`https://cdn.test/${storage.lastKey()}`);

        const fetched = await server.fetch(
            request(`/_raurus/api/assets/${assetId}`)
        );

        expect(fetched.status).toBe(302);
    });
});

describe("createRaurusServer upload handling", () => {
    it("lets a handling storage answer upload requests before routing", async () => {
        const storage = new MemoryStorage();
        const calls: UploadRequestOptions[] = [];

        const handling: UploadHandlingStorage = {
            createUploadUrl: async (input) =>
                await storage.createUploadUrl(input),
            headObject: async (key) => await storage.headObject(key),
            getObject: async (key) => await storage.getObject(key),
            deleteObject: async (key) => {
                await storage.deleteObject(key);
            },
            handleUploadRequest: async (incoming, options) => {
                await Promise.resolve();
                calls.push(options);

                if (
                    new URL(incoming.url).pathname.startsWith(
                        options.uploadPath
                    )
                ) {
                    return new Response(null, { status: 204 });
                }

                return null;
            },
        };

        const server = createRaurusServer({
            storage: handling,
            database: createMemoryRepository(),
            path: "/custom",
            allowAnonymousWrites: true,
            upload: { path: "/direct", maxBytes: 123 },
        });

        const upload = await server.fetch(
            request("/custom/raurus-upload", { method: "PUT" })
        );

        expect(upload.status).toBe(404);
        expect(calls.at(-1)).toStrictEqual({
            uploadPath: "/custom/direct",
            maxBytes: 123,
        });

        const handled = await server.fetch(
            request("/custom/direct/assets/a.png", { method: "PUT" })
        );

        expect(handled.status).toBe(204);

        const created = await server.fetch(
            jsonRequest("https://example.com/custom/assets", {
                method: "POST",
                body: { filename: "a.png", contentType: "image/png" },
            })
        );

        expect(created.status).toBe(201);
        expect(storage.uploads.at(-1)?.uploadPath).toBe("/custom/direct");
    });
});

describe("createRaurusServer docs and spec", () => {
    it("serves the Scalar reference", async () => {
        const { server } = setup();

        const docs = await server.fetch(request("/_raurus/api/docs"));

        expect(docs.status).toBe(200);
        expect(docs.headers.get("content-type")).toContain("text/html");
        await expect(docs.text()).resolves.toContain(
            "Scalar.createApiReference"
        );
    });

    it("serves the OpenAPI document", async () => {
        const { server } = setup();

        const spec = await server.fetch(request("/_raurus/api/spec.json"));

        expect(spec.status).toBe(200);

        const specBody = await readObject(spec);
        const { paths } = specBody;

        if (!isRecord(paths)) {
            throw new Error("Expected paths object");
        }

        expect(Object.keys(paths)).toStrictEqual(
            expect.arrayContaining([
                "/pages/{pageId}",
                "/assets",
                "/assets/{assetId}",
            ])
        );
    });

    it("allows configuring and disabling docs", async () => {
        const { server } = setup({
            path: "/custom/editor",
            docs: { path: "/reference", specPath: "/openapi.json" },
        });

        const docs = await server.fetch(request("/custom/editor/reference"));

        expect(docs.status).toBe(200);

        const spec = await server.fetch(request("/custom/editor/openapi.json"));

        expect(spec.status).toBe(200);

        const disabled = setup({ docs: false });

        const disabledDocs = await disabled.server.fetch(
            request("/_raurus/api/docs")
        );

        expect(disabledDocs.status).toBe(404);
    });

    it("maps Valibot validation issues into the error response", async () => {
        const { server } = setup();

        const response = await server.fetch(
            jsonRequest("https://example.com/_raurus/api/assets", {
                method: "POST",
                body: { filename: "a.png", contentType: 123 },
            })
        );

        expect(response.status).toBe(400);

        const body = await readObject(response);
        const { error } = body;

        if (!isRecord(error)) {
            throw new Error("Expected error object");
        }

        expect(error["issues"]).toStrictEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    path: [{ key: "body" }, { key: "contentType" }],
                }),
            ])
        );
    });
});

describe("createRaurusServer authorization", () => {
    it("denies mutations by default and allows public reads", async () => {
        const server = createRaurusServer({
            storage: new MemoryStorage(),
            database: createMemoryRepository(),
        });

        const read = await server.fetch(request(pagePath("home")));

        expect(read.status).toBe(200);

        const write = await server.fetch(saveText("home", "hero", "Hello"));

        expect(write.status).toBe(401);
        await expect(write.json()).resolves.toStrictEqual({
            error: {
                code: "UNAUTHORIZED",
                message: "Authentication required.",
            },
        });

        const assetCreate = await server.fetch(
            jsonRequest("https://example.com/_raurus/api/assets", {
                method: "POST",
                body: { filename: "a.png", contentType: "image/png" },
            })
        );

        expect(assetCreate.status).toBe(401);
    });

    it("calls the authorizer with operation and decoded params", async () => {
        const calls: AuthorizeInput[] = [];

        const { server } = setup({
            allowAnonymousWrites: false,
            authorize: (input) => {
                calls.push(input);

                if (input.operation === "page:read") {
                    return { allowed: false, status: 403 };
                }

                if (input.operation === "placeholder:write") {
                    return { allowed: true };
                }

                return { allowed: false, status: 401 };
            },
        });

        const forbidden = await server.fetch(request(pagePath("about/team")));

        expect(forbidden.status).toBe(403);
        await expect(forbidden.json()).resolves.toStrictEqual({
            error: { code: "FORBIDDEN", message: "Forbidden." },
        });

        const saved = await server.fetch(
            saveText("about/team", "hero", "Hello")
        );

        expect(calls).toStrictEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    operation: "page:read",
                    pageId: "about/team",
                }),
                expect.objectContaining({
                    operation: "placeholder:write",
                    pageId: "about/team",
                    placeholderId: "hero",
                }),
            ])
        );

        const assetCreate = await server.fetch(
            jsonRequest("https://example.com/_raurus/api/assets", {
                method: "POST",
                body: { filename: "a.png", contentType: "image/png" },
            })
        );

        expect({
            saved: saved.status,
            asset: assetCreate.status,
            lastOperation: calls.at(-1)?.operation,
        }).toStrictEqual({
            saved: 200,
            asset: 401,
            lastOperation: "asset:create",
        });
    });

    it("gates docs through docs:read when an authorizer is present", async () => {
        const calls: AuthorizeInput[] = [];

        const { server } = setup({
            allowAnonymousWrites: false,
            authorize: (input) => {
                calls.push(input);

                return {
                    allowed: input.operation !== "docs:read",
                    status: 403,
                };
            },
        });

        const docs = await server.fetch(request("/_raurus/api/docs"));

        expect(docs.status).toBe(403);

        const spec = await server.fetch(request("/_raurus/api/spec.json"));

        expect(spec.status).toBe(403);
        expect(calls.map((call) => call.operation)).toStrictEqual([
            "docs:read",
            "docs:read",
        ]);
    });

    it("rejects cross-origin unsafe requests and accepts trusted origins", async () => {
        const { server } = setup({
            trustedOrigins: ["https://trusted.test"],
        });

        const body = JSON.stringify({
            filename: "a.png",
            contentType: "image/png",
        });

        const createWith = async (headers: Record<string, string>) =>
            await server.fetch(
                new Request("https://example.com/_raurus/api/assets", {
                    method: "POST",
                    headers: {
                        "content-type": "application/json",
                        ...headers,
                    },
                    body,
                })
            );

        const crossOrigin = await createWith({
            origin: "https://evil.test",
        });

        await expect(crossOrigin.json()).resolves.toMatchObject({
            error: { code: "FORBIDDEN" },
        });

        const trusted = await createWith({ origin: "https://trusted.test" });

        const sameOrigin = await createWith({
            origin: "https://example.com",
        });

        const fetchMetadata = await createWith({
            "sec-fetch-site": "cross-site",
        });

        const sameOriginMetadata = await createWith({
            "sec-fetch-site": "same-origin",
        });

        expect({
            crossOrigin: crossOrigin.status,
            trusted: trusted.status,
            sameOrigin: sameOrigin.status,
            fetchMetadata: fetchMetadata.status,
            sameOriginMetadata: sameOriginMetadata.status,
        }).toStrictEqual({
            crossOrigin: 403,
            trusted: 201,
            sameOrigin: 201,
            fetchMetadata: 403,
            sameOriginMetadata: 201,
        });
    });

    it("rejects invalid trusted origins at construction", () => {
        expect(() =>
            createRaurusServer({
                storage: new MemoryStorage(),
                database: createMemoryRepository(),
                trustedOrigins: ["not a valid origin"],
            })
        ).toThrow(TypeError);
    });
});
