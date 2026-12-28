import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vite-plus/test";

import { createMemoryRepository } from "./database/memory";
import { createRaurus } from "./raurus";
import type { ObjectStorage } from "./storage/types";

const SECRET = "test-secret-value-that-is-long-enough-1234567890";

const createStorage: () => ObjectStorage = () => ({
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

            const snapshot = await raurus.getPageSnapshot(
                new Request("http://localhost:3000/api/content/pages/home"),
                "/home"
            );

            expect(snapshot).toStrictEqual({
                ok: true,
                snapshot: {
                    pageId: "/home",
                    placeholders: [],
                    canEdit: false,
                    hasUnpublishedDraft: false,
                },
                setCookies: [],
            });

            await expect(
                raurus.getPageSnapshot(
                    new Request("http://localhost:3000/"),
                    "/about/"
                )
            ).resolves.toMatchObject({
                ok: true,
                snapshot: { pageId: "/about" },
            });

            const pageResponse = await raurus.fetch(
                new Request("http://localhost:3000/api/content/pages/home")
            );

            const docsResponse = await raurus.fetch(
                new Request("http://localhost:3000/api/content/spec.json")
            );

            const pageBody: unknown = JSON.parse(await pageResponse.text());

            expect({
                pageStatus: pageResponse.status,
                pageBody,
                docsStatus: docsResponse.status,
            }).toStrictEqual({
                pageStatus: 200,
                pageBody: { pageId: "home", placeholders: [] },
                docsStatus: 401,
            });
        } finally {
            database.close();
        }
    });

    it("returns canEdit true for an authenticated owner session", async () => {
        const database = new DatabaseSync(":memory:");

        try {
            const content = createMemoryRepository();

            const raurus = createRaurus({
                content,
                authDatabase: database,
                storage: createStorage(),
                baseURL: "http://localhost:3000",
                secret: SECRET,
                setupToken: "test-setup-token",
            });

            await content.savePlaceholder("/home", {
                placeholder_id: "hero",
                type: "text",
                content: "Draft",
            });
            await content.publishPage("/home");

            const setupResponse = await raurus.fetch(
                new Request("http://localhost:3000/_raurus/setup", {
                    method: "POST",
                    headers: {
                        "content-type": "application/x-www-form-urlencoded",
                        origin: "http://localhost:3000",
                    },
                    body: new URLSearchParams({
                        token: "test-setup-token",
                        email: "owner@example.com",
                        password: "password123",
                    }),
                })
            );

            expect(setupResponse.status).toBe(303);

            const setCookies =
                setupResponse.headers.getSetCookie?.() ??
                [setupResponse.headers.get("set-cookie")].filter(
                    (value): value is string => value !== null
                );

            const sessionCookie = setCookies.find((value) =>
                value.startsWith("raurus.session_token=")
            );

            if (sessionCookie === undefined) {
                throw new Error("Missing session cookie");
            }

            const cookie = sessionCookie.split(";")[0] ?? "";

            const snapshot = await raurus.getPageSnapshot(
                new Request("http://localhost:3000/", {
                    headers: { cookie },
                }),
                "/home"
            );

            expect(snapshot).toMatchObject({
                ok: true,
                snapshot: {
                    pageId: "/home",
                    canEdit: true,
                    hasUnpublishedDraft: false,
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Draft",
                        },
                    ],
                },
            });

            await content.savePlaceholder("/home", {
                placeholder_id: "hero",
                type: "text",
                content: "Draft change",
            });

            const ownerSnapshot = await raurus.getPageSnapshot(
                new Request("http://localhost:3000/", {
                    headers: { cookie },
                }),
                "/home"
            );

            expect(ownerSnapshot).toMatchObject({
                ok: true,
                snapshot: {
                    canEdit: true,
                    hasUnpublishedDraft: true,
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Draft",
                        },
                    ],
                },
            });

            const publicSnapshot = await raurus.getPageSnapshot(
                new Request("http://localhost:3000/"),
                "/home"
            );

            expect(publicSnapshot).toMatchObject({
                ok: true,
                snapshot: {
                    canEdit: false,
                    hasUnpublishedDraft: false,
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Draft",
                        },
                    ],
                },
            });
        } finally {
            database.close();
        }
    });

    it("includes an adapter-resolved locale on snapshots when supplied", async () => {
        const database = new DatabaseSync(":memory:");

        try {
            const raurus = createRaurus({
                content: createMemoryRepository(),
                authDatabase: database,
                storage: createStorage(),
                baseURL: "http://localhost:3000",
                secret: SECRET,
                setupToken: "test-setup-token",
            });

            await expect(
                raurus.getPageSnapshot(
                    new Request("http://localhost:3000/"),
                    "/de/about",
                    { locale: "de" }
                )
            ).resolves.toStrictEqual({
                ok: true,
                snapshot: {
                    pageId: "/de/about",
                    placeholders: [],
                    canEdit: false,
                    hasUnpublishedDraft: false,
                    locale: "de",
                },
                setCookies: [],
            });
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
