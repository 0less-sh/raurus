import type { Data } from "@raurus/core";
// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
// oxlint-disable eslint/no-script-url -- validates rejection of unsafe URL schemes.
import { createLocaleQualifiedRaurusPagePaths } from "@raurus/core/page-paths";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vite-plus/test";

import { BrowserStorageError } from "@/store/errors";
import type {
    BrowserAsset,
    BrowserPageRecord,
    BrowserPageStore,
} from "@/store/types";

import { createBrowserRaurusController } from "./browser-raurus-controller";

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

const link = (id: string, href: string, label = "Link") =>
    ({
        placeholder_id: id,
        type: "link",
        link: href,
        text: label,
    }) satisfies Data;

const makeAsset = (id: string, blob: Blob, filename = `${id}.png`) => ({
    id,
    blob,
    filename,
    contentType: blob.type,
    size: blob.size,
    createdAt: "2026-01-01T00:00:00.000Z",
});

const copyRecord = (record: BrowserPageRecord) => ({
    pageId: record.pageId,
    draft: record.draft.map((item) => ({ ...item })),
    published: record.published.map((item) => ({ ...item })),
});

interface StoreDoubleOptions {
    record?: BrowserPageRecord;
    assets?: ReadonlyMap<string, BrowserAsset>;
    onSaveDraft?: (pageId: string, draft: readonly Data[]) => Promise<void>;
    onPublishPage?: (pageId: string) => Promise<boolean>;
    onClearPage?: (pageId: string) => Promise<void>;
    onDeleteAsset?: (assetId: string) => Promise<void>;
}

const createStoreDouble = (options: StoreDoubleOptions = {}) => {
    let record = copyRecord(
        options.record ?? { pageId: "/", draft: [], published: [] }
    );

    const assets =
        options.assets === undefined
            ? new Map<string, BrowserAsset>()
            : new Map(options.assets);

    let nextAssetNumber = 1;

    interface StoreCallLog {
        loadPage: string[];
        saveDraft: { pageId: string; draft: Data[] }[];
        publishPage: string[];
        clearPage: string[];
        createAsset: { blob: Blob; filename: string | undefined }[];
        deleteAsset: string[];
        close: number;
    }

    const calls: StoreCallLog = {
        loadPage: [],
        saveDraft: [],
        publishPage: [],
        clearPage: [],
        createAsset: [],
        deleteAsset: [],
        close: 0,
    };

    const store: BrowserPageStore = {
        loadPage: async (pageId) => {
            calls.loadPage.push(pageId);
            await Promise.resolve();

            return { ...copyRecord(record), pageId };
        },
        saveDraft: async (pageId, draft) => {
            calls.saveDraft.push({
                pageId,
                draft: draft.map((item) => ({ ...item })),
            });
            await Promise.resolve();

            if (options.onSaveDraft !== undefined) {
                await options.onSaveDraft(pageId, draft);
            }

            record = {
                ...record,
                pageId,
                draft: draft.map((item) => ({ ...item })),
            };
        },
        publishPage: async (pageId) => {
            calls.publishPage.push(pageId);
            await Promise.resolve();

            if (options.onPublishPage !== undefined) {
                return await options.onPublishPage(pageId);
            }

            const changed =
                JSON.stringify(record.draft) !==
                JSON.stringify(record.published);

            record = {
                ...record,
                pageId,
                published: record.draft.map((item) => ({ ...item })),
            };

            return changed;
        },
        clearPage: async (pageId) => {
            calls.clearPage.push(pageId);
            await Promise.resolve();

            if (options.onClearPage !== undefined) {
                await options.onClearPage(pageId);
            }

            record = { pageId, draft: [], published: [] };
        },
        createAsset: async (blob, details) => {
            calls.createAsset.push({ blob, filename: details?.filename });
            await Promise.resolve();

            const asset = makeAsset(
                `asset-${nextAssetNumber}`,
                blob,
                details?.filename ?? "image.png"
            );

            nextAssetNumber += 1;
            assets.set(asset.id, asset);

            return asset;
        },
        getAsset: async (assetId) => {
            await Promise.resolve();

            return assets.get(assetId) ?? null;
        },
        deleteAsset: async (assetId) => {
            calls.deleteAsset.push(assetId);
            await Promise.resolve();
            assets.delete(assetId);

            if (options.onDeleteAsset !== undefined) {
                await options.onDeleteAsset(assetId);
            }
        },
        close: () => {
            calls.close += 1;
        },
    };

    return { store, calls, assets };
};

const makeImageFile = (
    options: {
        bytes?: number;
        name?: string;
        type?: string;
    } = {}
) =>
    new File(
        [new Uint8Array(options.bytes ?? 4)],
        options.name ?? "cover.png",
        {
            type: options.type ?? "image/png",
        }
    );

describe(createBrowserRaurusController, () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/");
    });

    afterEach(() => {
        vi.useRealTimers();
        window.history.replaceState(null, "", "/");
    });

    it("normalizes Page ids, initializes once, and remains bound to an explicit Page", async () => {
        window.history.replaceState(null, "", "/docs/");
        const { store, calls } = createStoreDouble();
        const defaultController = createBrowserRaurusController({ store });

        expect(defaultController.pageId).toBe("/docs");

        await defaultController.initialize();
        await defaultController.initialize();

        expect(calls.loadPage).toStrictEqual(["/docs"]);

        await defaultController.dispose();

        const explicit = createBrowserRaurusController({
            store,
            pageId: "about/",
        });

        expect(explicit.pageId).toBe("/about");

        await explicit.initialize();

        expect(calls.loadPage).toStrictEqual(["/docs", "/about"]);

        await explicit.dispose();
    });

    it("resolves custom Page path policies and locale for the default Page", async () => {
        window.history.replaceState(null, "", "/docs/de/ueber-uns/");
        const { store, calls } = createStoreDouble();

        const pagePaths = createLocaleQualifiedRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            rewrites: { "/ueber-uns": "/about" },
        });

        const controller = createBrowserRaurusController({
            store,
            pagePaths,
            locale: "de",
        });

        expect(controller.pageId).toBe("/de/about");

        await controller.initialize();

        expect(calls.loadPage).toStrictEqual(["/de/about"]);

        await controller.dispose();
    });

    it("resolves stored browser asset references and reports missing assets", async () => {
        const blob = new Blob([new Uint8Array([1, 2, 3])], {
            type: "image/png",
        });

        const existing = makeAsset("asset-1", blob);

        const { store, calls } = createStoreDouble({
            record: {
                pageId: "/",
                draft: [
                    image("cover", "browser-asset:asset-1", "Stored cover"),
                    image("missing", "browser-asset:missing", "Missing cover"),
                ],
                published: [
                    image("cover", "browser-asset:asset-1", "Stored cover"),
                    image("missing", "browser-asset:missing", "Missing cover"),
                ],
            },
            assets: new Map([[existing.id, existing]]),
        });

        const errors: Error[] = [];
        let latest: Map<string, Data> | undefined;

        const controller = createBrowserRaurusController({
            store,
            onError: (error) => {
                errors.push(error);
            },
            onPlaceholdersChange: (placeholders) => {
                latest = placeholders;
            },
        });

        await controller.initialize();
        const cover = latest?.get("cover");
        const missing = latest?.get("missing");

        expect(cover?.type).toBe("image");

        const coverUrl = cover?.type === "image" ? cover.url : "";

        expect(coverUrl).toMatch(/^blob:/u);
        expect(missing).toStrictEqual(image("missing", "", "Missing cover"));
        expect(errors.map((error) => error.message)).toStrictEqual([
            'Browser asset "missing" is missing.',
            'Browser asset "missing" is missing.',
        ]);
        expect(controller.getState()).toStrictEqual({
            saveStatus: "idle",
            hasUnpublishedDraft: false,
            publishable: false,
        });

        await controller.dispose();

        expect(calls.close).toBe(0);
        await expect(fetch(coverUrl)).rejects.toThrow(
            /Failed to fetch|NetworkError/u
        );
    });

    it("ignores Capture, invalid, and duplicate changes and autosaves valid Draft edits", async () => {
        vi.useFakeTimers();

        const firstSaveStarted = Promise.withResolvers<undefined>();
        const secondSaveStarted = Promise.withResolvers<undefined>();
        let saveCalls = 0;

        const { store, calls } = createStoreDouble({
            onSaveDraft: async () => {
                saveCalls += 1;

                if (saveCalls === 1) {
                    firstSaveStarted.resolve(undefined);
                }

                if (saveCalls === 2) {
                    secondSaveStarted.resolve(undefined);
                }

                await Promise.resolve();
            },
        });

        const states: string[] = [];

        const controller = createBrowserRaurusController({
            store,
            debounceMs: 5,
            onStateChange: (state) => {
                states.push(state.saveStatus);
            },
        });

        await controller.initialize();
        states.length = 0;

        controller.handlePlaceholderChange(text("hero", "Captured"), "capture");
        controller.handlePlaceholderChange(null);
        controller.handlePlaceholderChange({
            placeholder_id: "",
            type: "text",
        });
        controller.handlePlaceholderChange(text("hero", "Initial"));

        expect(calls.saveDraft).toHaveLength(0);

        await vi.advanceTimersByTimeAsync(5);
        await firstSaveStarted.promise;
        await controller.flush();

        expect(calls.saveDraft[0]).toStrictEqual({
            pageId: "/",
            draft: [text("hero", "Initial")],
        });
        expect(states).toContain("saving");
        expect(controller.getState().saveStatus).toBe("saved");
        expect(controller.isDirty()).toBeFalsy();

        controller.handlePlaceholderChange(text("hero", "Initial"));
        await vi.advanceTimersByTimeAsync(5);

        expect(calls.saveDraft).toHaveLength(1);

        controller.handlePlaceholderChange(text("hero", "Updated"));
        await vi.advanceTimersByTimeAsync(5);
        await secondSaveStarted.promise;
        await controller.flush();

        expect(calls.saveDraft[1]?.draft).toStrictEqual([
            text("hero", "Updated"),
        ]);

        await controller.dispose();
    });

    it("serializes overlapping Draft saves until the latest change is persisted", async () => {
        const firstSave = Promise.withResolvers<undefined>();
        const firstSaveStarted = Promise.withResolvers<undefined>();
        let saveCalls = 0;

        const { store, calls } = createStoreDouble({
            onSaveDraft: async () => {
                saveCalls += 1;

                if (saveCalls === 1) {
                    firstSaveStarted.resolve(undefined);
                    await firstSave.promise;
                }
            },
        });

        const controller = createBrowserRaurusController({ store });
        await controller.initialize();

        controller.handlePlaceholderChange(text("hero", "First"));
        const flushPromise = controller.flush();
        await firstSaveStarted.promise;
        controller.handlePlaceholderChange(text("hero", "Second"));
        firstSave.resolve(undefined);
        await flushPromise;

        expect(calls.saveDraft.map((entry) => entry.draft)).toStrictEqual([
            [text("hero", "First")],
            [text("hero", "Second")],
        ]);
        expect(controller.isDirty()).toBeFalsy();
        expect(controller.getState().saveStatus).toBe("saved");

        await controller.dispose();
    });

    it("keeps dirty state and reports errors for failed saves and unsafe URL content", async () => {
        const { store, calls } = createStoreDouble();
        const errors: Error[] = [];

        const controller = createBrowserRaurusController({
            store,
            debounceMs: 5,
            onError: (error) => {
                errors.push(error);
            },
        });

        await controller.initialize();

        controller.handlePlaceholderChange(
            link("action", "javascript:alert(1)", "Unsafe")
        );

        await expect(controller.flush()).rejects.toBeInstanceOf(
            BrowserStorageError
        );
        expect(calls.saveDraft).toHaveLength(0);
        expect(controller.isDirty()).toBeTruthy();
        expect(controller.getState().saveStatus).toBe("error");
        expect(errors).toHaveLength(1);

        const blobController = createBrowserRaurusController({ store });
        await blobController.initialize();
        blobController.handlePlaceholderChange(
            image("cover", "blob:https://example.com/temporary")
        );

        await expect(blobController.flush()).rejects.toThrow(
            "temporary blob: URL that is not a browser asset"
        );

        const failingStore = createStoreDouble({
            onSaveDraft: async () => {
                await Promise.resolve();
                throw new Error("disk full");
            },
        });

        const failingErrors: Error[] = [];

        const failingController = createBrowserRaurusController({
            store: failingStore.store,
            onError: (error) => {
                failingErrors.push(error);
            },
        });

        await failingController.initialize();
        failingController.handlePlaceholderChange(text("hero", "Unsaved"));

        await expect(failingController.flush()).rejects.toThrow("disk full");
        expect(failingController.isDirty()).toBeTruthy();
        expect(failingController.getState().saveStatus).toBe("error");
        expect(failingErrors.map((error) => error.message)).toStrictEqual([
            "disk full",
        ]);

        await controller.dispose();
        await blobController.dispose();
        await failingController.dispose();
    });

    it("switches displayed placeholders between Draft and Published on edit-mode changes", async () => {
        const saveStarted = Promise.withResolvers<undefined>();

        const { store, calls } = createStoreDouble({
            record: {
                pageId: "/",
                draft: [text("hero", "Draft hero")],
                published: [text("hero", "Published hero")],
            },
            onSaveDraft: async () => {
                saveStarted.resolve(undefined);

                await Promise.resolve();
            },
        });

        const maps: Map<string, Data>[] = [];

        const controller = createBrowserRaurusController({
            store,
            onPlaceholdersChange: (placeholders) => {
                maps.push(placeholders);
            },
        });

        await controller.initialize();

        expect(maps.at(-1)?.get("hero")).toStrictEqual(
            text("hero", "Published hero")
        );

        controller.handleEditModeChange(true);

        expect(maps.at(-1)?.get("hero")).toStrictEqual(
            text("hero", "Draft hero")
        );

        controller.handlePlaceholderChange(text("hero", "Edited hero"));
        controller.handleEditModeChange(false);
        await saveStarted.promise;
        await controller.flush();

        expect(calls.saveDraft[0]?.draft).toStrictEqual([
            text("hero", "Edited hero"),
        ]);
        expect(maps.at(-1)?.get("hero")).toStrictEqual(
            text("hero", "Published hero")
        );
        expect(controller.getState().saveStatus).toBe("saved");

        await controller.dispose();
    });

    it("flushes on pagehide and beforeunload while dirty", async () => {
        const firstSaveStarted = Promise.withResolvers<undefined>();
        const secondSaveStarted = Promise.withResolvers<undefined>();
        let saveCalls = 0;

        const { store } = createStoreDouble({
            onSaveDraft: async () => {
                saveCalls += 1;

                if (saveCalls === 1) {
                    firstSaveStarted.resolve(undefined);
                }

                if (saveCalls === 2) {
                    secondSaveStarted.resolve(undefined);
                }

                await Promise.resolve();
            },
        });

        const controller = createBrowserRaurusController({
            store,
            debounceMs: 1000,
        });

        await controller.initialize();

        const cleanUnload = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(cleanUnload);

        expect(cleanUnload.defaultPrevented).toBeFalsy();

        controller.handlePlaceholderChange(text("hero", "Before unload"));
        const dirtyUnload = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(dirtyUnload);

        expect(dirtyUnload.defaultPrevented).toBeTruthy();

        window.dispatchEvent(new Event("pagehide"));
        await firstSaveStarted.promise;
        await controller.flush();

        expect(controller.isDirty()).toBeFalsy();

        controller.handlePlaceholderChange(text("hero", "Second unload"));
        window.dispatchEvent(new Event("pagehide"));
        await secondSaveStarted.promise;
        await controller.flush();
        await controller.dispose();
    });

    it("publishes Draft changes, treats no-ops as unchanged, and handles publish failures", async () => {
        const { store, calls } = createStoreDouble({
            record: {
                pageId: "/",
                draft: [text("hero", "Draft hero")],
                published: [text("hero", "Published hero")],
            },
        });

        const states: boolean[] = [];

        const controller = createBrowserRaurusController({
            store,
            onStateChange: (state) => {
                states.push(state.publishable);
            },
        });

        await controller.initialize();

        expect(controller.getState()).toStrictEqual({
            saveStatus: "idle",
            hasUnpublishedDraft: true,
            publishable: true,
        });

        await expect(controller.publish()).resolves.toBeTruthy();
        expect(calls.publishPage).toStrictEqual(["/"]);
        expect(controller.getState()).toStrictEqual({
            saveStatus: "published",
            hasUnpublishedDraft: false,
            publishable: false,
        });
        expect(states).toContain(true);

        await expect(controller.publish()).resolves.toBeFalsy();
        expect(calls.publishPage).toStrictEqual(["/"]);
        expect(controller.getState().saveStatus).toBe("idle");

        await controller.dispose();

        const unchangedStore = createStoreDouble({
            record: {
                pageId: "/",
                draft: [text("hero", "Changed")],
                published: [text("hero", "Original")],
            },
            onPublishPage: async () => {
                await Promise.resolve();

                return false;
            },
        });

        const unchanged = createBrowserRaurusController({
            store: unchangedStore.store,
        });

        await unchanged.initialize();

        await expect(unchanged.publish()).resolves.toBeFalsy();
        expect(unchanged.getState().saveStatus).toBe("idle");

        await unchanged.dispose();

        const publishErrors: Error[] = [];

        const failingStore = createStoreDouble({
            record: {
                pageId: "/",
                draft: [text("hero", "Changed")],
                published: [text("hero", "Original")],
            },
            onPublishPage: async () => {
                await Promise.resolve();
                throw new Error("publish unavailable");
            },
        });

        const failing = createBrowserRaurusController({
            store: failingStore.store,
            onError: (error) => {
                publishErrors.push(error);
            },
        });

        await failing.initialize();

        await expect(failing.publish()).rejects.toThrow("publish unavailable");
        expect(failing.getState().saveStatus).toBe("error");
        expect(failing.getState().publishable).toBeTruthy();
        expect(publishErrors.map((error) => error.message)).toStrictEqual([
            "publish unavailable",
        ]);

        await failing.dispose();
    });

    it("validates and stores uploaded images, prunes orphaned assets, and clears Page data", async () => {
        vi.useFakeTimers();

        const orphanDeleted = Promise.withResolvers<undefined>();

        const { store, calls, assets } = createStoreDouble({
            onDeleteAsset: async (assetId) => {
                if (assetId === "asset-1") {
                    orphanDeleted.resolve(undefined);
                }

                await Promise.resolve();
            },
        });

        const errors: Error[] = [];
        let latest: Map<string, Data> | undefined;

        const controller = createBrowserRaurusController({
            store,
            maxAssetBytes: 1024 * 1024,
            onError: (error) => {
                errors.push(error);
            },
            onPlaceholdersChange: (placeholders) => {
                latest = placeholders;
            },
        });

        await controller.initialize();

        await expect(
            controller.resolveImage(makeImageFile({ type: "" }))
        ).rejects.toThrow('Unsupported image type "unknown"');
        await expect(
            controller.resolveImage(makeImageFile({ type: "image/svg+xml" }))
        ).rejects.toThrow('Unsupported image type "image/svg+xml"');
        await expect(
            controller.resolveImage(makeImageFile({ bytes: 2 * 1024 * 1024 }))
        ).rejects.toThrow(
            "Image is too large (2 MB). Browser assets must be 1 MB or smaller."
        );
        expect(calls.createAsset).toHaveLength(0);

        const orphanUrl = await controller.resolveImage(
            makeImageFile({ name: "orphan.png" })
        );

        expect(orphanUrl).toMatch(/^blob:/u);
        expect(calls.createAsset[0]?.filename).toBe("orphan.png");

        await vi.advanceTimersByTimeAsync(0);
        await orphanDeleted.promise;

        expect(assets.has("asset-1")).toBeFalsy();

        const referencedUrl = await controller.resolveImage(
            makeImageFile({ name: "cover.png" })
        );

        expect(referencedUrl).toMatch(/^blob:/u);

        controller.handlePlaceholderChange(
            image("cover", referencedUrl, "Uploaded cover")
        );
        await controller.flush();

        expect(calls.saveDraft.at(-1)?.draft).toStrictEqual([
            image("cover", "browser-asset:asset-2", "Uploaded cover"),
        ]);

        await vi.advanceTimersByTimeAsync(0);
        await controller.flush();

        expect(calls.deleteAsset).toStrictEqual(["asset-1"]);

        await controller.clear();

        expect(calls.clearPage).toStrictEqual(["/"]);
        expect(calls.deleteAsset).toStrictEqual(["asset-1", "asset-2"]);
        expect(latest).toStrictEqual(new Map());
        expect(controller.getState()).toStrictEqual({
            saveStatus: "idle",
            hasUnpublishedDraft: false,
            publishable: false,
        });
        expect(errors).toStrictEqual([]);

        const clearErrors: Error[] = [];

        const failingStore = createStoreDouble({
            onClearPage: async () => {
                await Promise.resolve();
                throw new Error("storage denied");
            },
        });

        const failing = createBrowserRaurusController({
            store: failingStore.store,
            onError: (error) => {
                clearErrors.push(error);
            },
        });

        await failing.initialize();

        await expect(failing.clear()).rejects.toThrow("storage denied");
        expect(failing.getState().saveStatus).toBe("error");
        expect(clearErrors.map((error) => error.message)).toStrictEqual([
            "storage denied",
        ]);

        await failing.dispose();
        await controller.dispose();
    });

    it("flushes pending changes and is idempotent on dispose", async () => {
        const { store, calls } = createStoreDouble();

        const controller = createBrowserRaurusController({
            store,
            debounceMs: 1000,
        });

        await controller.initialize();
        controller.handlePlaceholderChange(text("hero", "Pending"));

        await controller.dispose();
        await controller.dispose();

        expect(calls.saveDraft).toHaveLength(1);
        expect(calls.saveDraft[0]?.draft).toStrictEqual([
            text("hero", "Pending"),
        ]);
        expect(calls.close).toBe(0);
    });
});
