import { createIndexedDbBrowserStore } from "@raurus/browser";
import type { BrowserPageStore } from "@raurus/browser";
// oxlint-disable vitest/max-expects -- React browser editing integration flows assert Provider, DOM, and IndexedDB outcomes together.
import { RaurusEditableText, RaurusProvider, useRaurus } from "@raurus/react";
import type { Data, RaurusContextValue } from "@raurus/react";
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { RaurusBrowserProvider, useRaurusBrowser } from "../index";
import type { UseRaurusBrowserResult } from "../index";

const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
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
        notify: () => {
            waiters.shift()?.();
        },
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

describe("react browser editing", () => {
    let root: Root | undefined;
    const databaseNames: string[] = [];
    const stores: BrowserPageStore[] = [];

    const registerDatabase = () => {
        const name = `raurus-browser-react-test-${crypto.randomUUID()}`;
        databaseNames.push(name);

        return name;
    };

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
        databaseNames.length = 0;
        stores.length = 0;
    });

    afterEach(async () => {
        const current = root;

        if (current) {
            await act(async () => {
                current.unmount();
                await flush();
            });
            root = undefined;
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

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const tree = (
            <RaurusBrowserProvider
                debounceMs={5}
                fallback={<output>Loading browser content…</output>}
                pageId="/"
                store={observed.store}
            >
                <Capture />
                <RaurusEditableText as="h1" id="hero">
                    Authored heading
                </RaurusEditableText>
            </RaurusBrowserProvider>
        );

        const load = observed.loads.wait();
        const container = await mount(tree);

        expect(container.textContent).toContain("Loading browser content…");

        await act(async () => {
            await load;
            await flush();
        });

        expect(context).toBeDefined();
        expect(container.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );

        const save = observed.saves.wait();

        await act(async () => {
            context?.upsertPlaceholder("hero", {
                placeholder_id: "hero",
                type: "text",
                content: "Draft heading",
            });
            await flush();
        });
        await act(async () => {
            await save;
            await flush();
        });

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
        await act(async () => {
            didPublish = (await context?.requestPublish()) ?? false;
            await flush();
        });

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
            {
                placeholder_id: "hero",
                type: "text",
                content: "Draft heading",
            } satisfies Data,
        ]);

        reader.close();

        await act(async () => {
            root?.unmount();
            await flush();
        });
        root = undefined;
        document.body.innerHTML = "";

        context = undefined;
        const reloadLoad = observed.loads.wait();
        const reloaded = await mount(tree);
        await act(async () => {
            await reloadLoad;
            await flush();
        });

        expect(context).toBeDefined();
        expect(reloaded.querySelector("h1")?.textContent).toBe("Draft heading");
    });

    it("exposes useRaurusBrowser clear and Provider props", async () => {
        const databaseName = registerDatabase();
        const observed = createObservedStore(databaseName);
        stores.push(observed.base);
        let browser: UseRaurusBrowserResult | undefined;
        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const Harness = () => {
            const result = useRaurusBrowser({
                store: observed.store,
                debounceMs: 5,
                pageId: "/",
            });

            browser = result;

            if (!result.ready) {
                return <output>Loading</output>;
            }

            return (
                <RaurusProvider
                    key={result.providerKey}
                    {...result.providerProps}
                >
                    <Capture />
                    <RaurusEditableText as="h1" id="hero">
                        Authored heading
                    </RaurusEditableText>
                </RaurusProvider>
            );
        };

        const firstLoad = observed.loads.wait();
        const firstContainer = await mount(<Harness />);
        await act(async () => {
            await firstLoad;
            await flush();
        });

        expect(browser?.ready).toBeTruthy();
        expect(context).toBeDefined();

        const save = observed.saves.wait();

        await act(async () => {
            context?.upsertPlaceholder("hero", {
                placeholder_id: "hero",
                type: "text",
                content: "Browser heading",
            });
            await flush();
        });
        await act(async () => {
            await save;
            await flush();
        });

        expect(context?.state.saveStatus).toBe("saved");

        await act(async () => {
            await browser?.flush();
            await flush();
        });

        expect(firstContainer.querySelector("h1")?.textContent).toBe(
            "Browser heading"
        );

        let published = false;
        await act(async () => {
            published = (await context?.requestPublish()) ?? false;
            await flush();
        });

        expect(published).toBeTruthy();

        const firstBrowser = browser;

        await act(async () => {
            root?.unmount();
            await flush();
        });
        root = undefined;
        document.body.innerHTML = "";

        context = undefined;
        const reloadLoad = observed.loads.wait();
        const container = await mount(<Harness />);
        await act(async () => {
            await reloadLoad;
            await flush();
        });

        expect(browser).toBeDefined();
        expect(browser).not.toBe(firstBrowser);
        expect(browser?.ready).toBeTruthy();
        expect(context).toBeDefined();
        expect(container.querySelector("h1")?.textContent).toBe(
            "Browser heading"
        );

        await act(async () => {
            await browser?.clear();
            await flush();
        });

        expect(container.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );
        expect(browser?.saveStatus).toBe("idle");

        const reader = createIndexedDbBrowserStore({ databaseName });

        await expect(reader.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [],
            published: [],
        });

        reader.close();
    });
});
