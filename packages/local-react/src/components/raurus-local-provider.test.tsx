import { createIndexedDbLocalStore } from "@raurus/local";
import type { LocalPageStore } from "@raurus/local";
// oxlint-disable vitest/max-expects -- React local editing integration flows assert Provider, DOM, and IndexedDB outcomes together.
import { RaurusEditableText, RaurusProvider, useRaurus } from "@raurus/react";
import type { Data, RaurusContextValue } from "@raurus/react";
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { RaurusLocalProvider, useRaurusLocal } from "../index";
import type { UseRaurusLocalResult } from "../index";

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
    const base = createIndexedDbLocalStore({ databaseName });
    const loads = createWaitQueue();
    const saves = createWaitQueue();

    const store: LocalPageStore = {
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

describe("react local editing", () => {
    let root: Root | undefined;
    const databaseNames: string[] = [];
    const stores: LocalPageStore[] = [];

    const registerDatabase = () => {
        const name = `raurus-local-react-test-${crypto.randomUUID()}`;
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

    it("loads, autosaves, publishes, and reloads a Page through RaurusLocalProvider", async () => {
        const databaseName = registerDatabase();
        const observed = createObservedStore(databaseName);
        stores.push(observed.base);
        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const tree = (
            <RaurusLocalProvider
                debounceMs={5}
                fallback={<output>Loading local content…</output>}
                pageId="/"
                store={observed.store}
            >
                <Capture />
                <RaurusEditableText as="h1" id="hero">
                    Authored heading
                </RaurusEditableText>
            </RaurusLocalProvider>
        );

        const load = observed.loads.wait();
        const container = await mount(tree);

        expect(container.textContent).toContain("Loading local content…");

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

        const reader = createIndexedDbLocalStore({ databaseName });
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

    it("exposes useRaurusLocal clear and Provider props", async () => {
        const databaseName = registerDatabase();
        const observed = createObservedStore(databaseName);
        stores.push(observed.base);
        let local: UseRaurusLocalResult | undefined;
        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const Harness = () => {
            const result = useRaurusLocal({
                store: observed.store,
                debounceMs: 5,
                pageId: "/",
            });

            local = result;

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

        expect(local?.ready).toBeTruthy();
        expect(context).toBeDefined();

        const save = observed.saves.wait();

        await act(async () => {
            context?.upsertPlaceholder("hero", {
                placeholder_id: "hero",
                type: "text",
                content: "Local heading",
            });
            await flush();
        });
        await act(async () => {
            await save;
            await flush();
        });

        expect(context?.state.saveStatus).toBe("saved");

        await act(async () => {
            await local?.flush();
            await flush();
        });

        expect(firstContainer.querySelector("h1")?.textContent).toBe(
            "Local heading"
        );

        let published = false;
        await act(async () => {
            published = (await context?.requestPublish()) ?? false;
            await flush();
        });

        expect(published).toBeTruthy();

        const firstLocal = local;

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

        expect(local).toBeDefined();
        expect(local).not.toBe(firstLocal);
        expect(local?.ready).toBeTruthy();
        expect(context).toBeDefined();
        expect(container.querySelector("h1")?.textContent).toBe(
            "Local heading"
        );

        await act(async () => {
            await local?.clear();
            await flush();
        });

        expect(container.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );
        expect(local?.saveStatus).toBe("idle");

        const reader = createIndexedDbLocalStore({ databaseName });

        await expect(reader.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [],
            published: [],
        });

        reader.close();
    });
});
