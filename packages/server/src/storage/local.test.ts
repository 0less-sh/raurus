import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { createLocalStorage } from "./local";

const withTempDirectory = async (run: (directory: string) => Promise<void>) => {
    const directory = await mkdtemp(path.join(tmpdir(), "raurus-local-"));

    try {
        await run(directory);
    } finally {
        await rm(directory, { recursive: true, force: true });
    }
};

const uploadTo = async (
    storage: ReturnType<typeof createLocalStorage>,
    key: string,
    bytes: Uint8Array<ArrayBuffer>,
    uploadPath = "/_raurus/api/uploads"
) => {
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

describe(createLocalStorage, () => {
    it("round-trips signed uploads through the filesystem", async () => {
        await withTempDirectory(async (directory) => {
            const storage = createLocalStorage({
                directory,
                signingSecret: "test-secret",
            });

            const bytes = new TextEncoder().encode("png-bytes");

            const upload = await storage.createUploadUrl({
                key: "assets/hero.png",
                contentType: "image/png",
                expiresIn: 60,
                uploadPath: "/_raurus/api/uploads",
            });

            expect(upload.url).toContain(
                "/_raurus/api/uploads/assets/hero.png"
            );

            const response = await storage.handleUploadRequest(
                new Request(`https://example.com${upload.url}`, {
                    method: "PUT",
                    headers: upload.headers,
                    body: bytes,
                }),
                { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
            );

            expect(response?.status).toBe(204);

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

            await expect(
                storage.headObject("assets/hero.png")
            ).resolves.toBeNull();
        });
    });

    it("rejects tampered signatures, expired URLs, traversal keys, and oversized uploads", async () => {
        await withTempDirectory(async (directory) => {
            const storage = createLocalStorage({
                directory,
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

            expect(tamperedResponse?.status).toBe(403);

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

            expect(expiredResponse?.status).toBe(403);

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

            expect(traversal?.status).toBe(400);

            const oversized = await uploadTo(
                storage,
                "assets/big.png",
                new Uint8Array(65)
            );

            expect(oversized.status).toBe(413);
        });
    });

    it("ignores unrelated requests", async () => {
        await withTempDirectory(async (directory) => {
            const storage = createLocalStorage({
                directory,
                signingSecret: "test-secret",
            });

            const response = await storage.handleUploadRequest(
                new Request("https://example.com/_raurus/api/pages/home"),
                { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
            );

            expect(response).toBeNull();
        });
    });

    it("rejects an empty signing secret", () => {
        expect(() => createLocalStorage({ signingSecret: "   " })).toThrow(
            "signingSecret must not be empty."
        );
    });

    it("persists a signing secret when none is configured", async () => {
        await withTempDirectory(async (directory) => {
            const first = createLocalStorage({ directory });

            const firstUpload = await first.createUploadUrl({
                key: "assets/a.png",
                contentType: "image/png",
                expiresIn: 60,
            });

            const second = createLocalStorage({ directory });

            const secondUpload = await second.createUploadUrl({
                key: "assets/a.png",
                contentType: "image/png",
                expiresIn: 60,
            });

            expect(secondUpload.url).toContain("signature=");

            const accepted = await second.handleUploadRequest(
                new Request(`https://example.com${firstUpload.url}`, {
                    method: "PUT",
                    headers: firstUpload.headers,
                    body: new Uint8Array([1]),
                }),
                { uploadPath: "/_raurus/api/uploads", maxBytes: 64 }
            );

            expect(accepted?.status).toBe(204);
        });
    });
});
