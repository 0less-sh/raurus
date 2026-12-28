import { describe, expect, it } from "vite-plus/test";

import { r2Storage, s3miniStorage, s3Storage } from "./s3mini";

const requestUrl = (input: RequestInfo | URL): string => {
    if (typeof input === "string") {
        return input;
    }

    if (input instanceof URL) {
        return input.href;
    }

    return input.url;
};

const uploadInput = (key = "assets/a.png") => ({
    key,
    contentType: "image/png",
    expiresIn: 60,
});

describe(s3miniStorage, () => {
    it("presigns PUT uploads with signed content type", async () => {
        const storage = s3miniStorage({
            accessKeyId: "key",
            secretAccessKey: "secret",
            endpoint: "https://storage.example.com/bucket",
            region: "auto",
        });

        const upload = await storage.createUploadUrl({
            key: "assets/a.png",
            contentType: "image/png",
            expiresIn: 300,
        });

        const url = new URL(upload.url);

        expect(upload).toMatchObject({
            method: "PUT",
            headers: { "Content-Type": "image/png" },
        });
        expect(url.pathname).toBe("/bucket/assets/a.png");
        expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
        expect(url.searchParams.get("X-Amz-SignedHeaders")).toContain(
            "content-type"
        );
        expect(new Date(upload.expiresAt).getTime()).toBeGreaterThan(
            Date.now()
        );
    });

    it("checks object existence and size with HEAD requests", async () => {
        const requests: { method: string; url: string }[] = [];
        let exists = true;

        const storage = s3miniStorage({
            accessKeyId: "key",
            secretAccessKey: "secret",
            endpoint: "https://storage.example.com/bucket",
            region: "auto",
            fetch: async (input, init) => {
                requests.push({
                    method: init?.method ?? "GET",
                    url: requestUrl(input),
                });

                if (!exists) {
                    await Promise.resolve();

                    return new Response(null, { status: 404 });
                }

                await Promise.resolve();

                return new Response(null, {
                    status: 200,
                    headers: {
                        "content-length": "42",
                        etag: '"abc"',
                    },
                });
            },
        });

        await expect(storage.headObject("assets/a.png")).resolves.toStrictEqual(
            {
                size: 42,
            }
        );
        expect(requests.every((entry) => entry.method === "HEAD")).toBeTruthy();

        exists = false;

        await expect(
            storage.headObject("assets/missing.png")
        ).resolves.toBeNull();
    });

    it("streams objects and returns null for missing keys", async () => {
        const bytes = new TextEncoder().encode("hello");
        let found = true;

        const storage = s3miniStorage({
            accessKeyId: "key",
            secretAccessKey: "secret",
            endpoint: "https://storage.example.com/bucket",
            region: "auto",
            fetch: async () => {
                await Promise.resolve();

                if (!found) {
                    return new Response(null, { status: 404 });
                }

                return new Response(bytes, {
                    status: 200,
                    headers: {
                        "content-type": "image/png",
                        "content-length": String(bytes.byteLength),
                        etag: '"etag"',
                    },
                });
            },
        });

        const object = await storage.getObject("assets/a.png");

        expect(object).toMatchObject({
            contentType: "image/png",
            contentLength: 5,
            etag: '"etag"',
        });

        const body = object?.body ?? null;

        expect(body).not.toBeNull();

        const text = body === null ? "" : await new Response(body).text();

        expect(text).toBe("hello");

        found = false;

        await expect(
            storage.getObject("assets/missing.png")
        ).resolves.toBeNull();
    });

    it("deletes objects and exposes public URLs when configured", async () => {
        let deletedUrl = "";

        const storage = s3miniStorage({
            accessKeyId: "key",
            secretAccessKey: "secret",
            endpoint: "https://storage.example.com/bucket",
            region: "auto",
            publicBaseUrl: "https://cdn.example.com/",
            fetch: async (input, init) => {
                await Promise.resolve();
                deletedUrl = `${requestUrl(input)} ${init?.method ?? ""}`;

                return new Response(null, { status: 204 });
            },
        });

        await storage.deleteObject("assets/a.png");

        expect(deletedUrl).toContain("DELETE");
        expect(storage.publicUrl?.("assets/a.png")).toBe(
            "https://cdn.example.com/assets/a.png"
        );
    });

    it("does not expose publicUrl without a base URL", () => {
        const storage = s3miniStorage({
            accessKeyId: "key",
            secretAccessKey: "secret",
            endpoint: "https://storage.example.com/bucket",
        });

        expect(storage.publicUrl).toBeUndefined();
    });
});

describe("storage presets", () => {
    it("builds bucket-scoped R2 endpoints with region auto", async () => {
        const storage = r2Storage({
            accountId: "account",
            bucket: "bucket",
            accessKeyId: "key",
            secretAccessKey: "secret",
            publicBaseUrl: "https://cdn.example.com",
        });

        const upload = await storage.createUploadUrl(uploadInput());
        const url = new URL(upload.url);

        expect(url.host).toBe("account.r2.cloudflarestorage.com");
        expect(url.pathname).toBe("/bucket/assets/a.png");
        expect(url.searchParams.get("X-Amz-Credential")).toContain("/auto/s3/");
        expect(storage.publicUrl?.("assets/a.png")).toBe(
            "https://cdn.example.com/assets/a.png"
        );
    });

    it("builds virtual-hosted S3 endpoints unless overridden", async () => {
        const preset = s3Storage({
            bucket: "bucket",
            region: "us-east-1",
            accessKeyId: "key",
            secretAccessKey: "secret",
        });

        const presetUpload = await preset.createUploadUrl(uploadInput());

        expect(new URL(presetUpload.url).host).toBe(
            "bucket.s3.us-east-1.amazonaws.com"
        );

        const custom = s3Storage({
            bucket: "bucket",
            region: "us-east-1",
            accessKeyId: "key",
            secretAccessKey: "secret",
            endpoint: "https://storage.example.com/bucket",
        });

        const customUpload = await custom.createUploadUrl(uploadInput());

        expect(new URL(customUpload.url).host).toBe("storage.example.com");
    });
});
