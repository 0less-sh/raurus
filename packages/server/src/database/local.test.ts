import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { createLocalRepository } from "./local";

describe(createLocalRepository, () => {
    it("persists placeholders and asset metadata across reopen", async () => {
        const directory = await mkdtemp(path.join(tmpdir(), "raurus-db-"));
        const databasePath = path.join(directory, "nested", "raurus.sqlite");

        try {
            const repository = createLocalRepository({ path: databasePath });
            await repository.savePlaceholder("home", {
                placeholder_id: "hero",
                type: "text",
                content: "Hello",
            });
            const now = new Date().toISOString();
            await repository.saveAsset({
                id: "asset-1",
                objectKey: "assets/asset-1.png",
                status: "ready",
                contentType: "image/png",
                size: 4,
                filename: "hero.png",
                pageId: "home",
                placeholderId: "hero",
                url: "/_raurus/api/assets/asset-1",
                createdAt: now,
                updatedAt: now,
            });
            repository.close();

            const reopened = createLocalRepository({ path: databasePath });

            try {
                await expect(
                    reopened.listPlaceholders("home")
                ).resolves.toStrictEqual([
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "Hello",
                    },
                ]);
                await expect(
                    reopened.getAsset("asset-1")
                ).resolves.toMatchObject({
                    status: "ready",
                    size: 4,
                });
            } finally {
                reopened.close();
            }
        } finally {
            await rm(directory, { recursive: true, force: true });
        }
    });

    it("supports in-memory storage and idempotent close", async () => {
        const repository = createLocalRepository({ path: ":memory:" });
        await repository.savePlaceholder("home", {
            placeholder_id: "hero",
            type: "text",
            content: "Memory",
        });

        await expect(repository.listPlaceholders("home")).resolves.toHaveLength(
            1
        );

        repository.close();
        repository.close();

        expect(true).toBeTruthy();
    });
});
