import type { Data } from "@raurus/core-ui";
// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { DEFAULT_LOCAL_DRAWER_HINT } from "@raurus/local";
import type {
    LocalAsset,
    LocalPageRecord,
    LocalPageStore,
} from "@raurus/local";
import { StrictMode, act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { useRaurusLocal } from "./use-raurus-local";
import type {
    UseRaurusLocalOptions,
    UseRaurusLocalResult,
} from "./use-raurus-local";

const flush = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
};

const waitTick = async (): Promise<void> => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    setTimeout(() => {
        resolve(undefined);
    }, 5);
    await promise;
};

const settle = async (): Promise<void> => {
    await act(async () => {
        await waitTick();
        await flush();
    });
};

const waitFor = async (
    predicate: () => boolean,
    message = "Timed out waiting for React local state."
): Promise<void> => {
    const deadline = Date.now() + 2000;

    while (!predicate()) {
        if (Date.now() > deadline) {
            throw new Error(message);
        }

        // oxlint-disable-next-line eslint/no-await-in-loop -- polls async React local controller state between ticks.
        await settle();
    }
};

const text = (id: string, content: string): Data => ({
    placeholder_id: id,
    type: "text",
    content,
});

interface MemoryStoreOptions {
    initial?: Readonly<Record<string, LocalPageRecord>>;
    loadError?: Error;
    publishError?: Error;
}

const createMemoryStore = (options: MemoryStoreOptions = {}) => {
    const pages = new Map<string, LocalPageRecord>(
        Object.entries(options.initial ?? {}).map(([pageId, record]) => [
            pageId,
            {
                pageId,
                draft: record.draft.map((item) => ({ ...item })),
                published: record.published.map((item) => ({ ...item })),
            },
        ])
    );

    const assets = new Map<string, LocalAsset>();
    let nextAsset = 1;

    const calls = {
        loadPage: [] as string[],
        saveDraft: [] as { pageId: string; draft: Data[] }[],
        publishPage: [] as string[],
        clearPage: [] as string[],
        createAsset: [] as string[],
        deleteAsset: [] as string[],
        close: 0,
    };

    const store: LocalPageStore = {
        loadPage: async (pageId) => {
            calls.loadPage.push(pageId);
            await Promise.resolve();

            if (options.loadError !== undefined) {
                throw options.loadError;
            }

            const record = pages.get(pageId);

            return {
                pageId,
                draft: record?.draft.map((item) => ({ ...item })) ?? [],
                published: record?.published.map((item) => ({ ...item })) ?? [],
            };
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

            const asset: LocalAsset = {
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

describe(useRaurusLocal, () => {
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
                await waitTick();
                await flush();
            });
            root = undefined;
        }

        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
    });

    const renderHook = async (
        options: UseRaurusLocalOptions,
        wrapper?: (element: ReactNode) => ReactNode
    ): Promise<{ latest: () => UseRaurusLocalResult }> => {
        let latest: UseRaurusLocalResult | undefined;

        const Harness = ({
            options: current,
        }: {
            options: UseRaurusLocalOptions;
        }) => {
            latest = useRaurusLocal(current);

            return <output>{latest.ready ? "ready" : "loading"}</output>;
        };

        const element = <Harness options={options} />;
        await mount(wrapper === undefined ? element : wrapper(element));
        await waitFor(() => latest?.ready === true);

        return {
            latest: () => {
                if (latest === undefined) {
                    throw new Error("Hook result is not available.");
                }

                return latest;
            },
        };
    };

    it("loads the normalized page with Local defaults and allows option overrides", async () => {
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
            DEFAULT_LOCAL_DRAWER_HINT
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
            drawerHint: "Custom local hint",
            debounceMs: 5,
        });

        expect(custom.calls.loadPage).toStrictEqual(["/custom"]);
        expect(
            customHook.latest().providerKey.startsWith("/custom:")
        ).toBeTruthy();
        expect(customHook.latest().providerProps.canEdit).toBeFalsy();
        expect(customHook.latest().providerProps.hasAdminSurface).toBeTruthy();
        expect(customHook.latest().providerProps.drawerHint).toBe(
            "Custom local hint"
        );
    });

    it("wires Draft edits, save flushing, image resolution, publish, and clear", async () => {
        const { store, calls, pages, assets } = createMemoryStore();
        const hook = await renderHook({ store, debounceMs: 5 });
        const providerProps = () => hook.latest().providerProps;

        providerProps().onPlaceholderChange(text("hero", "Edited hero"), {
            ...changeDetails,
            reason: "editable",
        });
        await waitFor(() => hook.latest().saveStatus === "saved");

        expect(calls.saveDraft[0]?.draft).toStrictEqual([
            text("hero", "Edited hero"),
        ]);

        await waitFor(
            () => hook.latest().hasUnpublishedDraft && hook.latest().publishable
        );

        expect(providerProps().publishable).toBeTruthy();
        expect(providerProps().hasUnpublishedDraft).toBeTruthy();

        const uploaded = await providerProps().resolveImage(
            new File([new Uint8Array([1, 2, 3])], "cover.png", {
                type: "image/png",
            })
        );

        expect(uploaded).toMatch(/^blob:/u);
        expect(calls.createAsset).toStrictEqual(["cover.png"]);

        await expect(providerProps().onPublish()).resolves.toBeTruthy();

        await waitFor(() => hook.latest().saveStatus === "published");

        expect(calls.publishPage).toStrictEqual(["/"]);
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
        });

        const hook = await renderHook({ store });

        expect(hook.latest().placeholders?.get("hero")).toStrictEqual(
            text("hero", "Home")
        );

        await act(async () => {
            window.history.pushState(null, "", "/about/");
            await flush();
        });
        await waitFor(() => {
            const hero = hook.latest().placeholders?.get("hero");

            return hero?.type === "text" && hero.content === "About";
        });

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
            await waitTick();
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

        let latest: UseRaurusLocalResult | undefined;

        const Harness = ({ onError }: { onError: (error: Error) => void }) => {
            latest = useRaurusLocal({ store, onError });

            return <output>{latest.ready ? "ready" : "loading"}</output>;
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
        await waitFor(() => latest?.ready === true);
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

        await expect(latest.providerProps.onPublish()).rejects.toThrow(
            "publish failed"
        );

        await waitFor(() => latest?.saveStatus === "error");

        expect(firstErrors).toStrictEqual([]);
        expect(secondErrors.map((error) => error.message)).toStrictEqual([
            "publish failed",
        ]);
        expect(latest.hasUnpublishedDraft).toBeTruthy();
        expect(latest.publishable).toBeTruthy();
    });
});
