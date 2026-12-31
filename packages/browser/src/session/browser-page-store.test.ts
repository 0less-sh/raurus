// oxlint-disable vitest/max-expects -- adapter tests assert related load, save, publish, upload, and cleanup outcomes together.
// oxlint-disable vitest/prefer-to-be-falsy -- asserts explicit session capability values.
// oxlint-disable vitest/prefer-to-be-truthy -- asserts explicit session capability values.
// oxlint-disable eslint/no-script-url -- validates rejection of unsafe URL schemes.
import type { Data } from "@raurus/core";
import { describe, expect, it } from "vite-plus/test";

import type {
    BrowserAsset,
    BrowserPageRecord,
    BrowserPageStore,
} from "@/store/types";

import { createBrowserPageStore } from "./browser-page-store";

const text = (id: string, content: string) =>
    ({
        placeholder_id: id,
        type: "text",
        content,
    }) satisfies Data;

const image = (id: string, url: string, alt = "") =>
    ({
        placeholder_id: id,
        type: "image",
        url,
        alt,
    }) satisfies Data;

const copyRecord = (record: BrowserPageRecord) => ({
    pageId: record.pageId,
    draft: record.draft.map((item) => ({ ...item })),
    published: record.published.map((item) => ({ ...item })),
});

const createStoreDouble = (record: BrowserPageRecord) => {
    let current = copyRecord(record);
    const assets = new Map<string, BrowserAsset>();
    const deletedAssets: string[] = [];
    let nextAssetId = 1;

    const store: BrowserPageStore = {
        loadPage: async () => await Promise.resolve({ ...copyRecord(current) }),
        saveDraft: async (_pageId, draft) => {
            current = {
                ...current,
                draft: draft.map((item) => ({ ...item })),
            };
            await Promise.resolve();
        },
        publishPage: async () => {
            const changed =
                JSON.stringify(current.draft) !==
                JSON.stringify(current.published);

            current = {
                ...current,
                published: current.draft.map((item) => ({ ...item })),
            };
            await Promise.resolve();

            return changed;
        },
        clearPage: async () => {
            current = { ...current, draft: [], published: [] };
            await Promise.resolve();
        },
        createAsset: async (blob, details) => {
            const asset = {
                id: `asset-${nextAssetId}`,
                blob,
                filename: details?.filename ?? "image.png",
                contentType: blob.type,
                size: blob.size,
                createdAt: "2026-01-01T00:00:00.000Z",
            };

            nextAssetId += 1;
            assets.set(asset.id, asset);
            await Promise.resolve();

            return asset;
        },
        getAsset: async (assetId) => {
            await Promise.resolve();

            return assets.get(assetId) ?? null;
        },
        deleteAsset: async (assetId) => {
            deletedAssets.push(assetId);
            assets.delete(assetId);
            await Promise.resolve();
        },
        close: () => {},
    };

    return { store, assets, deletedAssets };
};

describe(createBrowserPageStore, () => {
    it("loads Published and Draft content with capability and draft status", async () => {
        const { store } = createStoreDouble({
            pageId: "/docs",
            draft: [text("hero", "Draft")],
            published: [text("hero", "Published")],
        });

        const pageStore = createBrowserPageStore({ store, pageId: "/docs" });

        await expect(pageStore.loadPublished()).resolves.toStrictEqual({
            canEdit: true,
            hasUnpublishedDraft: true,
            placeholders: [text("hero", "Published")],
        });
        await expect(pageStore.loadDraft()).resolves.toStrictEqual([
            text("hero", "Draft"),
        ]);
        await expect(pageStore.checkSession()).resolves.toBe(true);
    });

    it("saves stable browser-asset references, publishes, and clears", async () => {
        const { store, assets, deletedAssets } = createStoreDouble({
            pageId: "/docs",
            draft: [],
            published: [],
        });

        const pageStore = createBrowserPageStore({ store, pageId: "/docs" });
        const file = new File(["image"], "cover.png", { type: "image/png" });

        const blobUrl = await pageStore.uploadImage(file, {
            placeholderId: "cover",
        });

        expect(blobUrl.startsWith("blob:")).toBeTruthy();
        expect([...assets.values()][0]?.filename).toBe("cover.png");

        await pageStore.savePlaceholder(image("cover", blobUrl, "Cover"));

        const stored = await store.loadPage("/docs");
        const storedImage = stored.draft.find((item) => item.type === "image");

        expect(storedImage).toBeDefined();
        expect(storedImage?.alt).toBe("Cover");
        expect(storedImage?.url).toMatch(/^browser-asset:/u);

        await expect(pageStore.publish()).resolves.toStrictEqual({
            published: true,
            placeholders: [
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: blobUrl,
                    alt: "Cover",
                },
            ],
        });
        await expect(pageStore.publish()).resolves.toStrictEqual({
            published: false,
            placeholders: [
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: blobUrl,
                    alt: "Cover",
                },
            ],
        });

        await pageStore.clear?.();

        await expect(pageStore.loadPublished()).resolves.toStrictEqual({
            canEdit: true,
            hasUnpublishedDraft: false,
            placeholders: [],
        });
        expect(deletedAssets.length).toBeGreaterThan(0);
    });

    it("forwards explicit capability and validates uploads and unsafe URLs", async () => {
        const { store } = createStoreDouble({
            pageId: "/docs",
            draft: [],
            published: [],
        });

        const pageStore = createBrowserPageStore({
            store,
            pageId: "/docs",
            canEdit: false,
            allowedImageTypes: ["image/webp"],
            maxAssetBytes: 2,
        });

        await expect(pageStore.checkSession()).resolves.toBe(false);
        await expect(
            pageStore.uploadImage(
                new File(["img"], "cover.png", { type: "image/png" }),
                { placeholderId: null }
            )
        ).rejects.toThrow("Unsupported image type");
        await expect(
            pageStore.uploadImage(
                new File(["image"], "cover.webp", { type: "image/webp" }),
                { placeholderId: null }
            )
        ).rejects.toThrow("is too large");
        await expect(
            pageStore.savePlaceholder({
                placeholder_id: "link",
                type: "link",
                link: "javascript:alert(1)",
                text: "Unsafe",
            })
        ).rejects.toThrow(/Link URL scheme "javascript" is not supported/u);
    });
});
