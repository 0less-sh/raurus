// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { DEFAULT_BROWSER_DRAWER_HINT } from "@raurus/browser";
import type {
    BrowserAsset,
    BrowserPageRecord,
    BrowserPageStore,
} from "@raurus/browser";
import type { Data } from "@raurus/core-ui";
import {
    createLocaleQualifiedRaurusPagePaths,
    createRaurusTranslator,
    RAURUS_MESSAGE_KEY_ENUM,
} from "@raurus/shared";
import { StrictMode, act, useEffect } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { useRaurusBrowser } from "./use-raurus-browser";
import type {
    UseRaurusBrowserOptions,
    UseRaurusBrowserResult,
} from "./use-raurus-browser";

const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
};

const text = (id: string, content: string) =>
    ({
        placeholder_id: id,
        type: "text",
        content,
    }) satisfies Data;

interface MemoryStoreOptions {
    initial?: Readonly<Record<string, BrowserPageRecord>>;
    loadError?: Error;
    publishError?: Error;
    onLoadPage?: (pageId: string) => void;
    onSaveDraft?: (pageId: string, draft: readonly Data[]) => void;
}

const createMemoryStore = (options: MemoryStoreOptions = {}) => {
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

    interface StoreCallLog {
        loadPage: string[];
        saveDraft: { pageId: string; draft: Data[] }[];
        publishPage: string[];
        clearPage: string[];
        createAsset: string[];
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
            calls.publishPage.push(pageId);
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
            calls.clearPage.push(pageId);
            await Promise.resolve();
            pages.set(pageId, { pageId, draft: [], published: [] });
        },
        createAsset: async (blob, details) => {
            calls.createAsset.push(details?.filename ?? "image");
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
            calls.deleteAsset.push(assetId);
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
    let root: Root | undefined;

    const mount = async (element: ReactNode) => {
        const container = document.createElement("div");
        document.body.append(container);
        const current = createRoot(container);
        root = current;
        await act(async () => {
            current.render(element);
            await flush();
        });

        return container;
    };

    beforeEach(() => {
        Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
    });

    afterEach(async () => {
        const current = root;

        if (current !== undefined) {
            await act(async () => {
                current.unmount();
                await flush();
            });
            root = undefined;
        }

        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
    });

    const renderHook = async (
        options: UseRaurusBrowserOptions,
        wrapper?: (element: ReactNode) => ReactNode
    ) => {
        let latest: UseRaurusBrowserResult | undefined;
        const ready = Promise.withResolvers<undefined>();

        const Harness = ({
            options: current,
        }: {
            options: UseRaurusBrowserOptions;
        }) => {
            const result = useRaurusBrowser(current);
            latest = result;

            useEffect(() => {
                if (result.ready) {
                    ready.resolve(undefined);
                }
            }, [result.ready]);

            return <output>{result.ready ? "ready" : "loading"}</output>;
        };

        const element = <Harness options={options} />;
        await mount(wrapper === undefined ? element : wrapper(element));
        await act(async () => {
            await flush();
        });
        await ready.promise;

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
        expect(hook.latest().providerKey.startsWith("/about:")).toBeTruthy();
        expect(hook.latest().placeholders?.get("hero")).toStrictEqual(
            text("hero", "Published hero")
        );
        expect(hook.latest().providerProps.canEdit).toBeTruthy();
        expect(hook.latest().providerProps.hasAdminSurface).toBeFalsy();
        expect(hook.latest().providerProps.drawerHint).toBe(
            DEFAULT_BROWSER_DRAWER_HINT
        );
        expect(hook.latest().providerProps.saveStatus).toBe("idle");
        expect(hook.latest().providerProps.publishable).toBeFalsy();
        expect(hook.latest().providerProps.hasUnpublishedDraft).toBeFalsy();
        expect(errors).toStrictEqual([]);

        await act(async () => {
            root?.unmount();
            await flush();
        });
        root = undefined;

        expect(calls.close).toBe(0);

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
            customHook.latest().providerKey.startsWith("/custom:")
        ).toBeTruthy();
        expect(customHook.latest().providerProps.canEdit).toBeFalsy();
        expect(customHook.latest().providerProps.hasAdminSurface).toBeTruthy();
        expect(customHook.latest().providerProps.drawerHint).toBe(
            "Custom browser hint"
        );
    });

    it("resolves custom Page paths and locale and forwards the translator", async () => {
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

        const pagePaths = createLocaleQualifiedRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            rewrites: { "/ueber-uns": "/about" },
        });

        const translator = createRaurusTranslator({
            [RAURUS_MESSAGE_KEY_ENUM.DRAWER_HINT_BROWSER]: "Lokaler Entwurf.",
        });

        const hook = await renderHook({
            store,
            pagePaths,
            locale: "de",
            translator,
        });

        expect(calls.loadPage).toStrictEqual(["/de/about"]);
        expect(hook.latest().providerKey.startsWith("/de/about:")).toBeTruthy();
        expect(hook.latest().placeholders?.get("hero")).toStrictEqual(
            text("hero", "Localized hero")
        );
        expect(hook.latest().providerProps.locale).toBe("de");
        expect(hook.latest().providerProps.translator).toBe(translator);
        expect(hook.latest().providerProps.drawerHint).toBe("Lokaler Entwurf.");
    });

    it("wires Draft edits, save flushing, image resolution, publish, and clear", async () => {
        const saveStarted = Promise.withResolvers<undefined>();

        const { store, calls, pages, assets } = createMemoryStore({
            onSaveDraft: () => {
                saveStarted.resolve(undefined);
            },
        });

        const hook = await renderHook({ store, debounceMs: 5 });
        const providerProps = () => hook.latest().providerProps;

        await act(async () => {
            providerProps().onPlaceholderChange(text("hero", "Edited hero"), {
                ...changeDetails,
                reason: "editable",
            });
            await flush();
        });

        expect(hook.latest().saveStatus).toBe("saving");

        await act(async () => {
            await saveStarted.promise;
            await flush();
        });

        expect(calls.saveDraft[0]?.draft).toStrictEqual([
            text("hero", "Edited hero"),
        ]);
        expect(hook.latest().hasUnpublishedDraft).toBeTruthy();
        expect(hook.latest().publishable).toBeTruthy();
        expect(providerProps().publishable).toBeTruthy();
        expect(providerProps().hasUnpublishedDraft).toBeTruthy();

        const uploaded = await providerProps().resolveImage(
            new File([new Uint8Array([1, 2, 3])], "cover.png", {
                type: "image/png",
            })
        );

        expect(uploaded).toMatch(/^blob:/u);
        expect(calls.createAsset).toStrictEqual(["cover.png"]);

        await act(async () => {
            await expect(providerProps().onPublish()).resolves.toBeTruthy();

            await flush();
        });

        expect(calls.publishPage).toStrictEqual(["/"]);
        expect(hook.latest().saveStatus).toBe("published");
        expect(hook.latest().hasUnpublishedDraft).toBeFalsy();
        expect(hook.latest().publishable).toBeFalsy();
        expect(pages.get("/")?.published).toStrictEqual([
            text("hero", "Edited hero"),
        ]);

        await act(async () => {
            await providerProps().onSave({ reason: "exit" });
            await flush();
        });

        expect(calls.saveDraft.length).toBeGreaterThanOrEqual(1);

        const previousKey = hook.latest().providerKey;
        await act(async () => {
            await hook.latest().clear();
            await flush();
        });

        expect(hook.latest().providerKey).not.toBe(previousKey);
        expect(hook.latest().providerKey.endsWith(":1")).toBeTruthy();
        expect(calls.clearPage).toStrictEqual(["/"]);
        expect(hook.latest().providerProps.initialPlaceholders.size).toBe(0);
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

        expect(hook.latest().placeholders?.get("hero")).toStrictEqual(
            text("hero", "Home")
        );

        await act(async () => {
            window.history.pushState(null, "", "/about/");
            await flush();
        });
        await act(async () => {
            await aboutLoaded.promise;
            await flush();
        });

        expect(hook.latest().placeholders?.get("hero")).toStrictEqual(
            text("hero", "About")
        );
        expect(hook.latest().providerKey.startsWith("/about:")).toBeTruthy();
        expect(calls.loadPage).toStrictEqual(["/", "/about"]);
        expect(calls.close).toBe(0);
    });

    it("reports load errors and survives StrictMode mounts", async () => {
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

        expect(failingHook.latest().ready).toBeTruthy();
        expect(failingHook.latest().placeholders).toStrictEqual(new Map());
        expect(errors.map((error) => error.message)).toContain(
            "IndexedDB unavailable"
        );

        await act(async () => {
            root?.unmount();
            await flush();
        });
        root = undefined;

        const strictStore = createMemoryStore();
        const strictErrors: Error[] = [];

        const strictHook = await renderHook(
            {
                store: strictStore.store,
                onError: (error) => {
                    strictErrors.push(error);
                },
            },
            (element) => <StrictMode>{element}</StrictMode>
        );

        expect(strictHook.latest().ready).toBeTruthy();
        expect(strictErrors).toStrictEqual([]);
        expect(strictStore.calls.close).toBe(0);
    });

    it("reports publish failures through the latest onError callback without dropping dirty state", async () => {
        const firstErrors: Error[] = [];
        const secondErrors: Error[] = [];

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

        let latest: UseRaurusBrowserResult | undefined;
        const ready = Promise.withResolvers<undefined>();

        const Harness = ({ onError }: { onError: (error: Error) => void }) => {
            const result = useRaurusBrowser({ store, onError });
            latest = result;

            useEffect(() => {
                if (result.ready) {
                    ready.resolve(undefined);
                }
            }, [result.ready]);

            return <output>{result.ready ? "ready" : "loading"}</output>;
        };

        const container = document.createElement("div");
        document.body.append(container);
        const current = createRoot(container);
        root = current;
        await act(async () => {
            current.render(
                <Harness
                    onError={(error) => {
                        firstErrors.push(error);
                    }}
                />
            );
            await flush();
        });
        await act(async () => {
            await flush();
        });
        await ready.promise;
        await act(async () => {
            current.render(
                <Harness
                    onError={(error) => {
                        secondErrors.push(error);
                    }}
                />
            );
            await flush();
        });

        if (latest === undefined) {
            throw new Error("Hook result is not available.");
        }

        const publishHandler = latest.providerProps.onPublish;

        await act(async () => {
            await expect(publishHandler()).rejects.toThrow("publish failed");

            await flush();
        });

        if (latest === undefined) {
            throw new Error("Hook result is not available.");
        }

        expect(firstErrors).toStrictEqual([]);
        expect(secondErrors.map((error) => error.message)).toStrictEqual([
            "publish failed",
        ]);
        expect(latest.saveStatus).toBe("error");
        expect(latest.hasUnpublishedDraft).toBeTruthy();
        expect(latest.publishable).toBeTruthy();
    });
});
