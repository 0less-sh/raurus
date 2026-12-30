// oxlint-disable vitest/max-expects -- integration flows assert Provider, DOM, and IndexedDB outcomes together.
import { createIndexedDbBrowserStore } from "@raurus/browser";
import type { BrowserPageStore } from "@raurus/browser";
import type { Data } from "@raurus/core";
import { RaurusEditableText, RaurusProvider, useRaurus } from "@raurus/vue";
import type { RaurusContextValue } from "@raurus/vue";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { createApp, defineComponent, h, nextTick } from "vue";
import type { App } from "vue";

import { RaurusBrowserProvider, useRaurusBrowser } from "../index";
import type { UseRaurusBrowserResult } from "../index";

const flush = async () => {
    await nextTick();
    await Promise.all(Array.from({ length: 8 }, async () => {}));
    await nextTick();
    await Promise.all(Array.from({ length: 8 }, async () => {}));
};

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

const createWaitQueue = () => {
    const waiters: (() => void)[] = [];

    return {
        notify: () => waiters.shift()?.(),
        wait: async () => {
            const { promise, resolve } = Promise.withResolvers<undefined>();
            waiters.push(() => {
                resolve(undefined);
            });
            await promise;
        },
    };
};

const createObservedStore = (databaseName: string) => {
    const base = createIndexedDbBrowserStore({ databaseName });
    const loads = createWaitQueue();
    const saves = createWaitQueue();

    const store: BrowserPageStore = {
        ...base,
        loadPage: async (pageId) => {
            const record = await base.loadPage(pageId);
            loads.notify();

            return record;
        },
        saveDraft: async (pageId, draft) => {
            await base.saveDraft(pageId, draft);
            saves.notify();
        },
    };

    return { base, store, loads, saves };
};

describe("vue browser editing", () => {
    let app: App | undefined;
    const databaseNames: string[] = [];
    const stores: BrowserPageStore[] = [];

    const registerDatabase = () => {
        const name = `raurus-browser-vue-test-${crypto.randomUUID()}`;
        databaseNames.push(name);

        return name;
    };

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
        databaseNames.length = 0;
        stores.length = 0;
    });

    afterEach(async () => {
        if (app) {
            app.unmount();
            app = undefined;
        }

        for (const store of stores.splice(0)) {
            store.close();
        }

        document.body.innerHTML = "";
        await Promise.all(databaseNames.map(deleteDatabase));
    });

    it("loads, autosaves, publishes, and reloads a Page through RaurusBrowserProvider", async () => {
        const databaseName = registerDatabase();
        const observed = createObservedStore(databaseName);
        stores.push(observed.base);
        let context: RaurusContextValue | undefined;

        const Capture = defineComponent({
            setup() {
                context = useRaurus();

                return () => null;
            },
        });

        const tree = () =>
            h(
                RaurusBrowserProvider,
                {
                    debounceMs: 5,
                    fallback: h("output", "Loading browser content…"),
                    pageId: "/",
                    store: observed.store,
                },
                () => [
                    h(Capture),
                    h(
                        RaurusEditableText,
                        { as: "h1", id: "hero" },
                        () => "Authored heading"
                    ),
                ]
            );

        const load = observed.loads.wait();
        const container = await mount(tree);

        expect(container.textContent).toContain("Loading browser content…");

        await load;
        await flush();

        expect(context).toBeDefined();
        expect(container.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );

        const save = observed.saves.wait();
        context?.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Draft heading",
        });
        await flush();
        await save;
        await flush();

        expect({
            heading: container.querySelector("h1")?.textContent,
            saveStatus: context?.state.saveStatus,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
        }).toStrictEqual({
            heading: "Draft heading",
            saveStatus: "saved",
            hasUnpublishedDraft: true,
            publishable: true,
        });

        const reader = createIndexedDbBrowserStore({ databaseName });
        const storedDraft = await reader.loadPage("/");

        expect(storedDraft.draft).toStrictEqual([
            {
                placeholder_id: "hero",
                type: "text",
                content: "Draft heading",
            } satisfies Data,
        ]);

        let didPublish = false;
        didPublish = (await context?.requestPublish()) ?? false;
        await flush();

        expect({
            published: didPublish,
            saveStatus: context?.state.saveStatus,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
        }).toStrictEqual({
            published: true,
            saveStatus: "published",
            hasUnpublishedDraft: false,
        });

        const afterPublish = await reader.loadPage("/");

        expect(afterPublish.published).toStrictEqual([
            { placeholder_id: "hero", type: "text", content: "Draft heading" },
        ]);

        reader.close();

        app?.unmount();
        app = undefined;
        document.body.innerHTML = "";
        context = undefined;

        const reloadLoad = observed.loads.wait();
        const reloaded = await mount(tree);
        await reloadLoad;
        await flush();

        expect(context).toBeDefined();
        expect(reloaded.querySelector("h1")?.textContent).toBe("Draft heading");
    });

    it("exposes useRaurusBrowser clear and Provider props", async () => {
        const databaseName = registerDatabase();
        const observed = createObservedStore(databaseName);
        stores.push(observed.base);
        let browser: UseRaurusBrowserResult | undefined;
        let context: RaurusContextValue | undefined;

        const Capture = defineComponent({
            setup() {
                context = useRaurus();

                return () => null;
            },
        });

        const Harness = defineComponent({
            setup() {
                const result = useRaurusBrowser({
                    store: observed.store,
                    debounceMs: 5,
                    pageId: "/",
                });

                browser = result;

                return () => {
                    if (!result.ready.value) {
                        return h("output", "Loading");
                    }

                    return h(
                        RaurusProvider,
                        {
                            key: result.providerKey.value,
                            ...result.providerProps.value,
                        },
                        () => [
                            h(Capture),
                            h(
                                RaurusEditableText,
                                { as: "h1", id: "hero" },
                                () => "Authored heading"
                            ),
                        ]
                    );
                };
            },
        });

        const firstLoad = observed.loads.wait();
        const firstContainer = await mount(() => h(Harness));
        await firstLoad;
        await flush();

        expect(browser?.ready.value).toBeTruthy();
        expect(context).toBeDefined();

        const save = observed.saves.wait();
        context?.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Browser heading",
        });
        await flush();
        await save;
        await flush();

        expect(context?.state.saveStatus).toBe("saved");

        await browser?.flush();
        await flush();

        expect(firstContainer.querySelector("h1")?.textContent).toBe(
            "Browser heading"
        );

        const published = (await context?.requestPublish()) ?? false;

        expect(published).toBeTruthy();

        const firstBrowser = browser;
        app?.unmount();
        app = undefined;
        document.body.innerHTML = "";
        context = undefined;

        const reloadLoad = observed.loads.wait();
        const container = await mount(() => h(Harness));
        await reloadLoad;
        await flush();

        expect(browser).not.toBe(firstBrowser);
        expect(browser?.ready.value).toBeTruthy();
        expect(container.querySelector("h1")?.textContent).toBe(
            "Browser heading"
        );

        await browser?.clear();
        await flush();

        expect(container.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );
        expect(browser?.saveStatus.value).toBe("idle");

        const reader = createIndexedDbBrowserStore({ databaseName });

        await expect(reader.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [],
            published: [],
        });

        reader.close();
    });
});
