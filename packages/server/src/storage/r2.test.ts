import { describe, expect, it } from "vite-plus/test";

import { r2BucketStorage } from "./r2";
import type { R2BucketLike, R2ObjectBodyLike } from "./r2";
import type { UploadHandlingStorage } from "./types";

interface StoredObject {
    bytes: Uint8Array<ArrayBuffer>;
    contentType: string;
}

const createFakeBucket = (): {
    bucket: R2BucketLike;
    objects: Map<string, StoredObject>;
} => {
    const objects = new Map<string, StoredObject>();

    const bucket: R2BucketLike = {
        head: async (key) => {
            await Promise.resolve();
            const object = objects.get(key);

            return object === undefined
                ? null
                : { size: object.bytes.byteLength };
        },
        get: async (key) => {
            await Promise.resolve();
            const object = objects.get(key);

            if (object === undefined) {
                return null;
            }

            const { body } = new Response(object.bytes);

            if (body === null) {
                throw new Error("Expected a response body.");
            }

            const result: R2ObjectBodyLike = {
                body,
                size: object.bytes.byteLength,
                etag: "fake-etag",
                httpMetadata: { contentType: object.contentType },
            };

            return result;
        },
        put: async (key, value, options) => {
            await Promise.resolve();
            objects.set(key, {
                bytes: new Uint8Array(value),
                contentType:
                    options?.httpMetadata?.contentType ??
                    "application/octet-stream",
            });

            return { key };
        },
        delete: async (key) => {
            await Promise.resolve();
            objects.delete(key);
        },
    };

    return { bucket, objects };
};

const uploadTo = async (
    storage: UploadHandlingStorage,
    key: string,
    bytes: Uint8Array<ArrayBuffer>,
    uploadPath = "/_raurus/api/uploads"
): Promise<Response> => {
    const upload = await storage.createUploadUrl({
        key,
        contentType: "image/png",
        expiresIn: 60,
        uploadPath,
    });

    const target = new URL(`https://example.com${upload.url}`);

    const response = await storage.handleUploadRequest(
        new Request(target, {
            method: "PUT",
            headers: upload.headers,
            body: bytes,
        }),
        { uploadPath, maxBytes: 64 }
    );

    if (response === null) {
        throw new Error("Expected upload response");
    }

    return response;
};

describe(r2BucketStorage, () => {
    it("round-trips signed uploads through the R2 bucket binding", async () => {
        const { bucket, objects } = createFakeBucket();

        const storage = r2BucketStorage({
            bucket,
            signingSecret: "test-secret",
        });

        const bytes = new TextEncoder().encode("png-bytes");

        const upload = await storage.createUploadUrl({
            key: "assets/hero.png",
            contentType: "image/png",
            expiresIn: 60,
            uploadPath: "/_raurus/api/uploads",
        });

        expect({
            method: upload.method,
            pathname: new URL(upload.url, "https://example.com").pathname,
        }).toStrictEqual({
            method: "PUT",
            pathname: "/_raurus/api/uploads/assets/hero.png",
        });

        const response = await storage.handleUploadRequest(
            new Request(`https://example.com${upload.url}`, {
                method: "PUT",
                headers: upload.headers,
                body: bytes,
            }),
            { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
        );

        expect(response?.status).toBe(204);
        expect(objects.get("assets/hero.png")).toStrictEqual({
            bytes,
            contentType: "image/png",
        });

        const head = await storage.headObject("assets/hero.png");
        const object = await storage.getObject("assets/hero.png");

        const text =
            object?.body === null || object?.body === undefined
                ? ""
                : await new Response(object.body).text();

        expect({
            head,
            contentType: object?.contentType,
            contentLength: object?.contentLength,
            text,
        }).toStrictEqual({
            head: { size: bytes.byteLength },
            contentType: "image/png",
            contentLength: bytes.byteLength,
            text: "png-bytes",
        });

        await storage.deleteObject("assets/hero.png");

        await expect(storage.headObject("assets/hero.png")).resolves.toBeNull();
    });

    it("rejects tampered signatures, wrong secrets, expired URLs, traversal keys, and oversized uploads", async () => {
        const { bucket } = createFakeBucket();

        const storage = r2BucketStorage({
            bucket,
            signingSecret: "test-secret",
        });

        const upload = await storage.createUploadUrl({
            key: "assets/hero.png",
            contentType: "image/png",
            expiresIn: 60,
        });

        const tampered = new URL(`https://example.com${upload.url}`);
        tampered.searchParams.set("signature", "wrong");

        const tamperedResponse = await storage.handleUploadRequest(
            new Request(tampered, {
                method: "PUT",
                headers: upload.headers,
                body: new Uint8Array([1]),
            }),
            { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
        );

        const otherStorage = r2BucketStorage({
            bucket,
            signingSecret: "other-secret",
        });

        const wrongSecretResponse = await otherStorage.handleUploadRequest(
            new Request(`https://example.com${upload.url}`, {
                method: "PUT",
                headers: upload.headers,
                body: new Uint8Array([1]),
            }),
            { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
        );

        const expired = new URL(`https://example.com${upload.url}`);
        expired.searchParams.set("expires", "1");

        const expiredResponse = await storage.handleUploadRequest(
            new Request(expired, {
                method: "PUT",
                headers: upload.headers,
                body: new Uint8Array([1]),
            }),
            { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
        );

        const wrongContentTypeResponse = await storage.handleUploadRequest(
            new Request(`https://example.com${upload.url}`, {
                method: "PUT",
                headers: { "Content-Type": "image/jpeg" },
                body: new Uint8Array([1]),
            }),
            { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
        );

        const traversalUpload = await storage.createUploadUrl({
            key: "../escape.png",
            contentType: "image/png",
            expiresIn: 60,
        });

        const traversalUrl = new URL(
            `https://example.com${traversalUpload.url}`
        );

        const traversal = await storage.handleUploadRequest(
            new Request(
                `https://example.com/_raurus/api/uploads/${encodeURIComponent("../escape.png")}${traversalUrl.search}`,
                {
                    method: "PUT",
                    headers: traversalUpload.headers,
                    body: new Uint8Array([1]),
                }
            ),
            { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
        );

        expect([
            tamperedResponse?.status,
            wrongSecretResponse?.status,
            expiredResponse?.status,
            wrongContentTypeResponse?.status,
            traversal?.status,
        ]).toStrictEqual([403, 403, 403, 403, 400]);

        const oversized = await uploadTo(
            storage,
            "assets/big.png",
            new Uint8Array(65)
        );

        expect(oversized.status).toBe(413);
    });

    it("ignores unrelated requests and rejects invalid keys", async () => {
        const { bucket } = createFakeBucket();

        const storage = r2BucketStorage({
            bucket,
            signingSecret: "test-secret",
        });

        const response = await storage.handleUploadRequest(
            new Request("https://example.com/_raurus/api/pages/home"),
            { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
        );

        expect(response).toBeNull();

        await expect(storage.headObject("../escape.png")).resolves.toBeNull();
        await expect(storage.getObject("../escape.png")).resolves.toBeNull();
    });
});
