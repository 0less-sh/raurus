import { createIndexedDbLocalStore } from "@raurus/local";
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

const waitFor = async (predicate: () => boolean): Promise<void> => {
    const deadline = Date.now() + 1500;

    while (!predicate()) {
        if (Date.now() > deadline) {
            throw new Error("Timed out waiting for React local editing.");
        }

        // oxlint-disable-next-line eslint/no-await-in-loop -- polls async React and IndexedDB state between ticks.
        await settle();
    }
};

const deleteDatabase = async (databaseName: string): Promise<void> => {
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

describe("react local editing", () => {
    let root: Root | undefined;
    const databaseNames: string[] = [];

    const registerDatabase = (): string => {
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
    });

    afterEach(async () => {
        const current = root;

        if (current) {
            await act(async () => {
                current.unmount();
                await waitTick();
                await flush();
            });
            root = undefined;
        }

        document.body.innerHTML = "";
        await Promise.all(databaseNames.map(deleteDatabase));
    });

    it("loads, autosaves, publishes, and reloads a Page through RaurusLocalProvider", async () => {
        const databaseName = registerDatabase();
        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const tree = (
            <RaurusLocalProvider
                databaseName={databaseName}
                debounceMs={5}
                fallback={<output>Loading local content…</output>}
                pageId="/"
            >
                <Capture />
                <RaurusEditableText as="h1" id="hero">
                    Authored heading
                </RaurusEditableText>
            </RaurusLocalProvider>
        );

        const container = await mount(tree);

        expect(container.textContent).toContain("Loading local content…");

        await waitFor(() => context !== undefined);

        expect(container.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );

        await act(async () => {
            context?.upsertPlaceholder("hero", {
                placeholder_id: "hero",
                type: "text",
                content: "Draft heading",
            });
            await flush();
        });
        await waitFor(() => context?.state.saveStatus === "saved");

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
            await waitTick();
            await flush();
        });
        root = undefined;
        document.body.innerHTML = "";

        context = undefined;
        const reloaded = await mount(tree);
        await waitFor(() => context !== undefined);

        expect(reloaded.querySelector("h1")?.textContent).toBe("Draft heading");
    });

    it("exposes useRaurusLocal clear and Provider props", async () => {
        const databaseName = registerDatabase();
        let local: UseRaurusLocalResult | undefined;
        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const Harness = () => {
            const result = useRaurusLocal({
                databaseName,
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

        const firstContainer = await mount(<Harness />);
        await waitFor(() => local?.ready === true && context !== undefined);

        await act(async () => {
            context?.upsertPlaceholder("hero", {
                placeholder_id: "hero",
                type: "text",
                content: "Local heading",
            });
            await flush();
        });
        await waitFor(() => context?.state.saveStatus === "saved");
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
            await waitTick();
            await flush();
        });
        root = undefined;
        document.body.innerHTML = "";

        const container = await mount(<Harness />);
        await waitFor(
            () =>
                local !== undefined &&
                local !== firstLocal &&
                local.ready &&
                context !== undefined
        );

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
