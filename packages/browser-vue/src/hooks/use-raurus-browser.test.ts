// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { DEFAULT_BROWSER_DRAWER_HINT } from "@raurus/browser";
import type {
    BrowserAsset,
    BrowserPageRecord,
    BrowserPageStore,
} from "@raurus/browser";
import type { Data } from "@raurus/core";
import { createLocaleQualifiedRaurusPagePaths } from "@raurus/core/page-paths";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { createApp, defineComponent, h, nextTick } from "vue";
import type { App } from "vue";

import { useRaurusBrowser } from "./use-raurus-browser";
import type {
    UseRaurusBrowserOptions,
    UseRaurusBrowserResult,
} from "./use-raurus-browser";

const flush = async () => {
    await nextTick();
    await Promise.all(Array.from({ length: 8 }, async () => {}));
    await nextTick();
    await Promise.all(Array.from({ length: 8 }, async () => {}));
};

const text = (id: string, content: string) =>
    ({
        placeholder_id: id,
        type: "text",
        content,
    }) satisfies Data;

const createMemoryStore = (
    options: {
        initial?: Readonly<Record<string, BrowserPageRecord>>;
        loadError?: Error;
        publishError?: Error;
        onLoadPage?: (pageId: string) => void;
        onSaveDraft?: (pageId: string, draft: readonly Data[]) => void;
    } = {}
) => {
    const pages = new Map<string, BrowserPageRecord>(
        Object.entries(options.initial ?? {}).map(([pageId, record]) => [
            pageId,
            {
                pageId,
                draft: record.draft.map((item) => ({ ...item })),
                published: record.published.map((item) => ({ ...item })),
            },
        ])
    );

    const assets = new Map<string, BrowserAsset>();
    let nextAsset = 1;

    const loadedPages: string[] = [];
    const savedDrafts: { pageId: string; draft: Data[] }[] = [];
    const publishedPages: string[] = [];
    const clearedPages: string[] = [];
    const createdAssets: string[] = [];
    const deletedAssets: string[] = [];

    const calls = {
        loadPage: loadedPages,
        saveDraft: savedDrafts,
        publishPage: publishedPages,
        clearPage: clearedPages,
        createAsset: createdAssets,
        deleteAsset: deletedAssets,
        close: 0,
    };

    const store: BrowserPageStore = {
        loadPage: async (pageId) => {
            loadedPages.push(pageId);
            await Promise.resolve();

            if (options.loadError !== undefined) {
                throw options.loadError;
            }

            const record = pages.get(pageId);

            const loaded = {
                pageId,
                draft: record?.draft.map((item) => ({ ...item })) ?? [],
                published: record?.published.map((item) => ({ ...item })) ?? [],
            };

            options.onLoadPage?.(pageId);

            return loaded;
        },
        saveDraft: async (pageId, draft) => {
            calls.saveDraft.push({
                pageId,
                draft: draft.map((item) => ({ ...item })),
            });
            await Promise.resolve();
            const existing = pages.get(pageId);
            pages.set(pageId, {
                pageId,
                draft: draft.map((item) => ({ ...item })),
                published:
                    existing?.published.map((item) => ({ ...item })) ?? [],
            });
            options.onSaveDraft?.(pageId, draft);
        },
        publishPage: async (pageId) => {
            publishedPages.push(pageId);
            await Promise.resolve();

            if (options.publishError !== undefined) {
                throw options.publishError;
            }

            const existing = pages.get(pageId) ?? {
                pageId,
                draft: [],
                published: [],
            };

            const changed =
                JSON.stringify(existing.draft) !==
                JSON.stringify(existing.published);

            pages.set(pageId, {
                ...existing,
                published: existing.draft.map((item) => ({ ...item })),
            });

            return changed;
        },
        clearPage: async (pageId) => {
            clearedPages.push(pageId);
            await Promise.resolve();
            pages.set(pageId, { pageId, draft: [], published: [] });
        },
        createAsset: async (blob, details) => {
            createdAssets.push(details?.filename ?? "image");
            await Promise.resolve();

            const asset: BrowserAsset = {
                id: `asset-${nextAsset}`,
                blob,
                filename: details?.filename ?? "image",
                contentType: blob.type,
                size: blob.size,
                createdAt: "2026-01-01T00:00:00.000Z",
            };

            nextAsset += 1;
            assets.set(asset.id, asset);

            return asset;
        },
        getAsset: async (assetId) => {
            await Promise.resolve();

            return assets.get(assetId) ?? null;
        },
        deleteAsset: async (assetId) => {
            deletedAssets.push(assetId);
            await Promise.resolve();
            assets.delete(assetId);
        },
        close: () => {
            calls.close += 1;
        },
    };

    return { store, calls, pages, assets };
};

const changeDetails = {
    reason: "imperative" as const,
    source: "programmatic" as const,
    cancel: () => {},
    canceled: false,
};

describe(useRaurusBrowser, () => {
    let app: App | undefined;

    const mount = async (render: () => ReturnType<typeof h>) => {
        const container = document.createElement("div");
        document.body.append(container);
        const current = createApp({ setup: () => render });
        current.mount(container);
        app = current;
        await flush();

        return container;
    };

    beforeEach(() => {
        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
    });

    afterEach(async () => {
        if (app) {
            app.unmount();
            app = undefined;
        }

        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
        await flush();
    });

    const renderHook = async (
        options: UseRaurusBrowserOptions,
        wrapper?: (child: ReturnType<typeof h>) => ReturnType<typeof h>
    ) => {
        let latest: UseRaurusBrowserResult | undefined;
        const ready = Promise.withResolvers<undefined>();

        const Harness = defineComponent({
            name: "Harness",
            setup() {
                const result = useRaurusBrowser(options);
                latest = result;

                return () => {
                    if (result.ready.value) {
                        ready.resolve(undefined);
                    }

                    return h(
                        "output",
                        result.ready.value ? "ready" : "loading"
                    );
                };
            },
        });

        const element = h(Harness);
        await mount(() => (wrapper === undefined ? element : wrapper(element)));
        await ready.promise;
        await flush();

        return {
            latest: () => {
                if (latest === undefined) {
                    throw new Error("Hook result is not available.");
                }

                return latest;
            },
        };
    };

    it("loads the normalized page with Browser defaults and allows option overrides", async () => {
        window.history.replaceState(null, "", "/about/");

        const { store, calls } = createMemoryStore({
            initial: {
                "/about": {
                    pageId: "/about",
                    draft: [text("hero", "Published hero")],
                    published: [text("hero", "Published hero")],
                },
            },
        });

        const errors: Error[] = [];

        const hook = await renderHook({
            store,
            onError: (error) => {
                errors.push(error);
            },
        });

        expect(calls.loadPage).toStrictEqual(["/about"]);
        expect(
            hook.latest().providerKey.value.startsWith("/about:")
        ).toBeTruthy();
        expect(hook.latest().placeholders.value?.get("hero")).toStrictEqual(
            text("hero", "Published hero")
        );
        expect(hook.latest().providerProps.value.canEdit).toBeTruthy();
        expect(hook.latest().providerProps.value.hasAdminSurface).toBeFalsy();
        expect(hook.latest().providerProps.value.drawerHint).toBe(
            DEFAULT_BROWSER_DRAWER_HINT
        );
        expect(hook.latest().providerProps.value.saveStatus).toBe("idle");
        expect(hook.latest().providerProps.value.publishable).toBeFalsy();
        expect(errors).toStrictEqual([]);

        const custom = createMemoryStore();

        const customHook = await renderHook({
            store: custom.store,
            pageId: "/custom/",
            canEdit: false,
            hasAdminSurface: true,
            drawerHint: "Custom browser hint",
            debounceMs: 5,
        });

        expect(custom.calls.loadPage).toStrictEqual(["/custom"]);
        expect(
            customHook.latest().providerKey.value.startsWith("/custom:")
        ).toBeTruthy();
        expect(customHook.latest().providerProps.value.canEdit).toBeFalsy();
        expect(
            customHook.latest().providerProps.value.hasAdminSurface
        ).toBeTruthy();
        expect(customHook.latest().providerProps.value.drawerHint).toBe(
            "Custom browser hint"
        );
    });

    it("resolves custom Page paths and locale", async () => {
        window.history.replaceState(null, "", "/docs/de/ueber-uns/");

        const { store, calls } = createMemoryStore({
            initial: {
                "/de/about": {
                    pageId: "/de/about",
                    draft: [text("hero", "Localized hero")],
                    published: [text("hero", "Localized hero")],
                },
            },
        });

        const hook = await renderHook({
            store,
            pagePaths: createLocaleQualifiedRaurusPagePaths({
                basePath: "/docs",
                locales: ["en", "de"],
                rewrites: { "/ueber-uns": "/about" },
            }),
            locale: "de",
        });

        expect(calls.loadPage).toStrictEqual(["/de/about"]);
        expect(hook.latest().placeholders.value?.get("hero")).toStrictEqual(
            text("hero", "Localized hero")
        );
    });

    it("wires Draft edits, save flushing, image resolution, publish, and clear", async () => {
        const saveStarted = Promise.withResolvers<undefined>();

        const { store, calls, pages, assets } = createMemoryStore({
            onSaveDraft: () => {
                saveStarted.resolve(undefined);
            },
        });

        const hook = await renderHook({ store, debounceMs: 5 });
        const providerProps = () => hook.latest().providerProps.value;

        providerProps().onPlaceholderChange(text("hero", "Edited hero"), {
            ...changeDetails,
            reason: "editable",
        });
        await flush();

        expect(hook.latest().saveStatus.value).toBe("saving");

        await saveStarted.promise;
        await flush();

        expect(calls.saveDraft[0]?.draft).toStrictEqual([
            text("hero", "Edited hero"),
        ]);
        expect(hook.latest().hasUnpublishedDraft.value).toBeTruthy();
        expect(hook.latest().publishable.value).toBeTruthy();
        expect(providerProps().publishable).toBeTruthy();

        const uploaded = await providerProps().resolveImage(
            new File([new Uint8Array([1, 2, 3])], "cover.png", {
                type: "image/png",
            })
        );

        expect(uploaded).toMatch(/^blob:/u);
        expect(calls.createAsset).toStrictEqual(["cover.png"]);

        await expect(providerProps().onPublish()).resolves.toBeTruthy();

        await flush();

        expect(calls.publishPage).toStrictEqual(["/"]);
        expect(hook.latest().saveStatus.value).toBe("published");
        expect(hook.latest().publishable.value).toBeFalsy();
        expect(pages.get("/")?.published).toStrictEqual([
            text("hero", "Edited hero"),
        ]);

        await providerProps().onSave({ reason: "exit" });
        await flush();

        expect(calls.saveDraft.length).toBeGreaterThanOrEqual(1);

        const previousKey = hook.latest().providerKey.value;
        await hook.latest().clear();
        await flush();

        expect(hook.latest().providerKey.value).not.toBe(previousKey);
        expect(hook.latest().providerKey.value.endsWith(":1")).toBeTruthy();
        expect(calls.clearPage).toStrictEqual(["/"]);
        expect(hook.latest().providerProps.value.initialPlaceholders.size).toBe(
            0
        );
        expect(assets.size).toBe(0);
        expect(calls.deleteAsset).toStrictEqual(["asset-1"]);
    });

    it("reloads when the pathname changes and cleans up controllers", async () => {
        const aboutLoaded = Promise.withResolvers<undefined>();

        const { store, calls } = createMemoryStore({
            initial: {
                "/": {
                    pageId: "/",
                    draft: [],
                    published: [text("hero", "Home")],
                },
                "/about": {
                    pageId: "/about",
                    draft: [],
                    published: [text("hero", "About")],
                },
            },
            onLoadPage: (pageId) => {
                if (pageId === "/about") {
                    aboutLoaded.resolve(undefined);
                }
            },
        });

        const hook = await renderHook({ store });

        expect(hook.latest().placeholders.value?.get("hero")).toStrictEqual(
            text("hero", "Home")
        );

        window.history.pushState(null, "", "/about/");
        await flush();
        await aboutLoaded.promise;
        await flush();

        expect(hook.latest().placeholders.value?.get("hero")).toStrictEqual(
            text("hero", "About")
        );
        expect(
            hook.latest().providerKey.value.startsWith("/about:")
        ).toBeTruthy();
        expect(calls.loadPage).toStrictEqual(["/", "/about"]);
        expect(calls.close).toBe(0);
    });

    it("reports load errors and survives remounts", async () => {
        const errors: Error[] = [];

        const failing = createMemoryStore({
            loadError: new Error("IndexedDB unavailable"),
        });

        const failingHook = await renderHook({
            store: failing.store,
            onError: (error) => {
                errors.push(error);
            },
        });

        expect(failingHook.latest().ready.value).toBeTruthy();
        expect(failingHook.latest().placeholders.value).toStrictEqual(
            new Map()
        );
        expect(errors.map((error) => error.message)).toContain(
            "IndexedDB unavailable"
        );
    });

    it("reports publish failures through onError without dropping dirty state", async () => {
        const errors: Error[] = [];

        const { store } = createMemoryStore({
            initial: {
                "/": {
                    pageId: "/",
                    draft: [text("hero", "Draft hero")],
                    published: [],
                },
            },
            publishError: new Error("publish failed"),
        });

        const hook = await renderHook({
            store,
            onError: (error) => {
                errors.push(error);
            },
        });

        await expect(
            hook.latest().providerProps.value.onPublish()
        ).rejects.toThrow("publish failed");

        await flush();

        expect(errors.map((error) => error.message)).toStrictEqual([
            "publish failed",
        ]);
        expect(hook.latest().saveStatus.value).toBe("error");
        expect(hook.latest().hasUnpublishedDraft.value).toBeTruthy();
    });
});
