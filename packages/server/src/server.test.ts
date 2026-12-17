import { describe, expect, it } from "vite-plus/test";

import { createMemoryRepository } from "./database/memory";
import { createRaurusServer } from "./server";
import type {
    ObjectStorage,
    StoredObject,
    UploadHandlingStorage,
    UploadRequestOptions,
} from "./storage/types";
import { isRecord } from "./type-guards";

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

        this.uploads.push({
            key: input.key,
            contentType: input.contentType,
            expiresIn: input.expiresIn,
            ...(input.uploadPath === undefined
                ? {}
                : { uploadPath: input.uploadPath }),
        });

        return {
            method: "PUT" as const,
            url: `https://storage.test/${input.key}?signature=test`,
            headers: { "Content-Type": input.contentType },
            expiresAt: new Date(
                Date.now() + input.expiresIn * 1000
            ).toISOString(),
        };
    }

    async headObject(key: string): Promise<{ size: number } | null> {
        await Promise.resolve();
        const object = this.objects.get(key);
        return object === undefined ? null : { size: object.data.byteLength };
    }

    async getObject(key: string): Promise<StoredObject | null> {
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

    async deleteObject(key: string): Promise<void> {
        await Promise.resolve();
        this.deleted.push(key);
        this.objects.delete(key);
    }

    put(key: string, data: Uint8Array<ArrayBuffer>, contentType = "image/png") {
        this.objects.set(key, { data, contentType, etag: `"${key}"` });
    }

    lastKey(): string {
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
    const server = createRaurusServer({ storage, database, ...overrides });
    return { storage, database, server };
};

const jsonRequest = (url: string, init: { method: string; body?: unknown }) =>
    new Request(url, {
        method: init.method,
        headers: { "content-type": "application/json" },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });

const request = (path: string, init?: RequestInit) =>
    new Request(`https://example.com${path}`, init);

const pngBytes = new Uint8Array([1, 2, 3, 4]);

const readObject = async (
    response: Response
): Promise<Record<string, unknown>> => {
    const body: unknown = await response.json();
    if (!isRecord(body)) {
        throw new Error("Expected JSON object");
    }

    return body;
};

const assetIdOf = (body: Record<string, unknown>): string => {
    const { asset } = body;
    if (!isRecord(asset) || typeof asset["id"] !== "string") {
        throw new Error("Expected asset id");
    }

    return asset["id"];
};

const pagePath = (pageId: string) =>
    `/api/raurus/pages/${encodeURIComponent(pageId)}`;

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

        const outside = await server.fetch(request("/api/raurus/pages/home"));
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

        const loaded = await server.fetch(request(pagePath("about/team")));
        expect(loaded.status).toBe(200);
        await expect(loaded.json()).resolves.toStrictEqual({
            pageId: "about/team",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Welcome",
                },
            ],
        });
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
            jsonRequest("https://example.com/api/raurus/assets", {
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
            request(`/api/raurus/assets/${assetId}/complete`, {
                method: "POST",
            })
        );
        await expect(completed.json()).resolves.toMatchObject({
            asset: {
                id: assetId,
                status: "ready",
                size: 4,
                url: `/api/raurus/assets/${assetId}`,
            },
        });

        const fetched = await server.fetch(
            request(`/api/raurus/assets/${assetId}`)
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
            jsonRequest("https://example.com/api/raurus/assets", {
                method: "POST",
                body: { filename: "a.png", contentType: "image/png" },
            })
        );
        const createdBody = await readObject(created);
        const assetId = assetIdOf(createdBody);
        const response = await server.fetch(
            request(`/api/raurus/assets/${assetId}/complete`, {
                method: "POST",
            })
        );
        expect(response.status).toBe(409);
    });

    it("rejects disallowed content types and oversized declarations", async () => {
        const { server } = setup();
        const svg = await server.fetch(
            jsonRequest("https://example.com/api/raurus/assets", {
                method: "POST",
                body: { filename: "x.svg", contentType: "image/svg+xml" },
            })
        );
        expect(svg.status).toBe(415);
        const tooBig = await server.fetch(
            jsonRequest("https://example.com/api/raurus/assets", {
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
            jsonRequest("https://example.com/api/raurus/assets", {
                method: "POST",
                body: { filename: "a.webp", contentType: "image/webp" },
            })
        );
        const createdBody = await readObject(created);
        const assetId = assetIdOf(createdBody);
        storage.put(storage.lastKey(), pngBytes, "image/webp");
        const completed = await server.fetch(
            request(`/api/raurus/assets/${assetId}/complete`, {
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
            request(`/api/raurus/assets/${assetId}`)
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

        const docs = await server.fetch(request("/api/raurus/docs"));
        expect(docs.status).toBe(200);
        expect(docs.headers.get("content-type")).toContain("text/html");
        await expect(docs.text()).resolves.toContain(
            "Scalar.createApiReference"
        );
    });

    it("serves the OpenAPI document", async () => {
        const { server } = setup();

        const spec = await server.fetch(request("/api/raurus/spec.json"));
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
            request("/api/raurus/docs")
        );
        expect(disabledDocs.status).toBe(404);
    });

    it("maps ArkType validation issues into the error response", async () => {
        const { server } = setup();
        const response = await server.fetch(
            jsonRequest("https://example.com/api/raurus/assets", {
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
                expect.objectContaining({ path: ["body", "contentType"] }),
            ])
        );
    });
});
