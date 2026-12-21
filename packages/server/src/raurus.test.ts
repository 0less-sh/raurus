import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vite-plus/test";

import { createMemoryRepository } from "./database/memory";
import { createRaurus } from "./raurus";
import type { ObjectStorage } from "./storage/types";

const SECRET = "test-secret-value-that-is-long-enough-1234567890";

const createStorage = (): ObjectStorage => ({
    createUploadUrl: async (input) => {
        await Promise.resolve();
        return {
            method: "PUT",
            url: `https://storage.test/${input.key}`,
            headers: { "Content-Type": input.contentType },
            expiresAt: new Date(
                Date.now() + input.expiresIn * 1000
            ).toISOString(),
        };
    },
    headObject: async () => {
        await Promise.resolve();
        return null;
    },
    getObject: async () => {
        await Promise.resolve();
        return null;
    },
    deleteObject: async () => {
        await Promise.resolve();
    },
});

describe(createRaurus, () => {
    it("routes admin and content API requests through one fetch handler", async () => {
        const database = new DatabaseSync(":memory:");
        try {
            const raurus = createRaurus({
                content: createMemoryRepository(),
                authDatabase: database,
                storage: createStorage(),
                adminPath: "/admin",
                path: "/api/content",
                baseURL: "http://localhost:3000",
                secret: SECRET,
                setupToken: "test-setup-token",
            });

            const adminResponse = await raurus.fetch(
                new Request("http://localhost:3000/admin")
            );
            expect({
                status: adminResponse.status,
                location: adminResponse.headers.get("location"),
            }).toStrictEqual({ status: 302, location: "/admin/setup" });

            const pageResponse = await raurus.fetch(
                new Request("http://localhost:3000/api/content/pages/home")
            );
            expect(pageResponse.status).toBe(200);
            await expect(pageResponse.json()).resolves.toStrictEqual({
                pageId: "home",
                placeholders: [],
            });

            const docsResponse = await raurus.fetch(
                new Request("http://localhost:3000/api/content/spec.json")
            );
            expect(docsResponse.status).toBe(401);
        } finally {
            database.close();
        }
    });

    it("resolves a dynamic base URL per request origin", async () => {
        const database = new DatabaseSync(":memory:");
        try {
            const raurus = createRaurus({
                content: createMemoryRepository(),
                authDatabase: database,
                storage: createStorage(),
                baseURL: (request) => new URL(request.url).origin,
                secret: SECRET,
                setupToken: "test-setup-token",
            });

            const first = await raurus.fetch(
                new Request("https://first.example/_raurus")
            );
            const second = await raurus.fetch(
                new Request("https://second.example/_raurus")
            );
            expect([
                first.status,
                first.headers.get("location"),
                second.status,
                second.headers.get("location"),
            ]).toStrictEqual([302, "/_raurus/setup", 302, "/_raurus/setup"]);
        } finally {
            database.close();
        }
    });
});
