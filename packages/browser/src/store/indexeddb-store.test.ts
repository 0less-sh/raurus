// oxlint-disable vitest/max-expects -- store integration tests assert persistence, cleanup, and validation outcomes together.
import type { Data } from "@raurus/core-ui";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { createBrowserAssetUrl } from "@/assets/browser-asset-url";

import { BrowserStorageError } from "./errors";
import { createIndexedDbBrowserStore } from "./indexeddb-store";
import type { BrowserPageStore } from "./types";

const textPlaceholder = (content: string) =>
    ({
        placeholder_id: "hero",
        type: "text",
        content,
    }) satisfies Data;

const imagePlaceholder = (assetId: string, alt = "Cover") =>
    ({
        placeholder_id: "cover",
        type: "image",
        url: createBrowserAssetUrl(assetId),
        alt,
    }) satisfies Data;

const makeBlob = (content: string) =>
    new Blob([content], { type: "image/png" });

const deleteDatabase = async (databaseName: string) => {
    const { promise, resolve, reject } = Promise.withResolvers<undefined>();
    const request = indexedDB.deleteDatabase(databaseName);
    request.addEventListener("success", () => {
        resolve(undefined);
    });
    request.addEventListener("error", () => {
        reject(request.error ?? new Error("Could not delete test database."));
    });
    request.addEventListener("blocked", () => {
        resolve(undefined);
    });
    await promise;
};

interface RawStoredPageRecord {
    version: number;
    pageId: string;
    draft: string;
    published: readonly unknown[];
}

const writeRawPage = async (
    databaseName: string,
    record: RawStoredPageRecord
) => {
    const { promise, resolve, reject } = Promise.withResolvers<undefined>();
    const request = indexedDB.open(databaseName, 1);
    request.addEventListener("error", () => {
        reject(request.error ?? new Error("Could not open test database."));
    });
    request.addEventListener("success", () => {
        const database = request.result;
        const transaction = database.transaction("pages", "readwrite");
        transaction.objectStore("pages").put(record);
        transaction.addEventListener("complete", () => {
            database.close();
            resolve(undefined);
        });
        transaction.addEventListener("error", () => {
            database.close();
            reject(
                transaction.error ?? new Error("Could not write test record.")
            );
        });
    });
    await promise;
};

describe(createIndexedDbBrowserStore, () => {
    const stores: BrowserPageStore[] = [];
    const databaseNames: string[] = [];

    const registerDatabase = () => {
        const name = `raurus-browser-store-test-${crypto.randomUUID()}`;
        databaseNames.push(name);

        return name;
    };

    const trackStore = (store: BrowserPageStore) => {
        stores.push(store);

        return store;
    };

    beforeEach(() => {
        stores.length = 0;
        databaseNames.length = 0;
    });

    afterEach(async () => {
        for (const store of stores.splice(0)) {
            store.close();
        }

        await Promise.all(databaseNames.splice(0).map(deleteDatabase));
    });

    it("loads empty pages and persists Draft across store instances", async () => {
        const databaseName = registerDatabase();
        const first = trackStore(createIndexedDbBrowserStore({ databaseName }));

        await expect(first.loadPage("about/")).resolves.toStrictEqual({
            pageId: "/about",
            draft: [],
            published: [],
        });

        const draft = [textPlaceholder("Draft heading")];
        await first.saveDraft("/about/", draft);

        await expect(first.loadPage("/about")).resolves.toStrictEqual({
            pageId: "/about",
            draft,
            published: [],
        });

        first.close();

        const second = trackStore(
            createIndexedDbBrowserStore({ databaseName })
        );

        await expect(second.loadPage("/about")).resolves.toStrictEqual({
            pageId: "/about",
            draft,
            published: [],
        });
    });

    it("publishes Draft content atomically and skips no-op publishes", async () => {
        const store = trackStore(
            createIndexedDbBrowserStore({ databaseName: registerDatabase() })
        );

        await store.saveDraft("/", [textPlaceholder("First")]);

        await expect(store.publishPage("/")).resolves.toBeTruthy();

        const firstLoaded = await store.loadPage("/");

        expect(firstLoaded.published).toStrictEqual([textPlaceholder("First")]);
        await expect(store.publishPage("/")).resolves.toBeFalsy();

        await store.saveDraft("/", [textPlaceholder("Second")]);
        const draftOnlyLoaded = await store.loadPage("/");

        expect(draftOnlyLoaded.published).toStrictEqual([
            textPlaceholder("First"),
        ]);
        await expect(store.publishPage("/")).resolves.toBeTruthy();
        await expect(store.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [textPlaceholder("Second")],
            published: [textPlaceholder("Second")],
        });
    });

    it("stores assets as blobs, resolves them, and removes replaced assets after publish", async () => {
        const store = trackStore(
            createIndexedDbBrowserStore({ databaseName: registerDatabase() })
        );

        const assetA = await store.createAsset(makeBlob("asset-a"), {
            filename: "a.png",
        });

        const assetB = await store.createAsset(makeBlob("asset-b"), {
            filename: "b.png",
        });

        const loadedAsset = await store.getAsset(assetA.id);

        expect(loadedAsset).toMatchObject({
            id: assetA.id,
            filename: "a.png",
            contentType: "image/png",
            size: 7,
        });
        await expect(loadedAsset?.blob.text()).resolves.toBe("asset-a");

        await store.saveDraft("/", [imagePlaceholder(assetA.id)]);
        await store.publishPage("/");
        await store.saveDraft("/", [imagePlaceholder(assetB.id)]);

        await expect(store.getAsset(assetA.id)).resolves.not.toBeNull();
        await expect(store.getAsset(assetB.id)).resolves.not.toBeNull();

        await store.publishPage("/");

        await expect(store.getAsset(assetA.id)).resolves.toBeNull();
        await expect(store.getAsset(assetB.id)).resolves.not.toBeNull();

        await store.saveDraft("/", [textPlaceholder("Text only")]);

        await expect(store.getAsset(assetB.id)).resolves.not.toBeNull();

        await store.publishPage("/");

        await expect(store.getAsset(assetB.id)).resolves.toBeNull();

        const assetC = await store.createAsset(makeBlob("asset-c"));

        expect(assetC.filename).toBe("");

        await store.deleteAsset(assetC.id);

        await expect(store.getAsset(assetC.id)).resolves.toBeNull();
    });

    it("clears page content and removes referenced assets", async () => {
        const store = trackStore(
            createIndexedDbBrowserStore({ databaseName: registerDatabase() })
        );

        const asset = await store.createAsset(makeBlob("clear-me"));
        await store.saveDraft("/page", [imagePlaceholder(asset.id)]);

        await store.clearPage("/page/");

        await expect(store.loadPage("/page")).resolves.toStrictEqual({
            pageId: "/page",
            draft: [],
            published: [],
        });
        await expect(store.getAsset(asset.id)).resolves.toBeNull();
    });

    it("validates input URLs and stored records", async () => {
        const store = trackStore(
            createIndexedDbBrowserStore({ databaseName: registerDatabase() })
        );

        await expect(
            store.saveDraft("/", [
                {
                    placeholder_id: "link",
                    type: "link",
                    // oxlint-disable-next-line eslint/no-script-url -- validates unsafe link scheme rejection.
                    link: "javascript:alert(1)",
                    text: "Bad link",
                },
            ])
        ).rejects.toThrow(/Link URL scheme "javascript" is not supported/u);

        await expect(
            store.saveDraft("/", [
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: "blob:https://example.test/1",
                    alt: "Temporary",
                },
            ])
        ).rejects.toThrow(/temporary blob: URL/u);

        await store.saveDraft("/broken", [textPlaceholder("Valid")]);
        store.close();
        const databaseName = databaseNames.at(-1);

        if (databaseName === undefined) {
            throw new Error("Missing test database name.");
        }

        await writeRawPage(databaseName, {
            version: 1,
            pageId: "/broken",
            draft: "not-an-array",
            published: [],
        });

        const reopened = trackStore(
            createIndexedDbBrowserStore({ databaseName })
        );

        await expect(reopened.loadPage("/broken")).rejects.toThrow(
            BrowserStorageError
        );
    });
});
