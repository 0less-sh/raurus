// oxlint-disable vitest/max-expects -- binding lifecycle tests assert load, resync, and disposal outcomes together.
import type { Data } from "@raurus/core";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import type {
    BrowserAsset,
    BrowserPageRecord,
    BrowserPageStore,
} from "@/store/types";

import { createBrowserRaurusBinding } from "./browser-raurus-binding";
import type { BrowserRaurusBinding } from "./types";

const text = (id: string, content: string) =>
    ({
        placeholder_id: id,
        type: "text",
        content,
    }) satisfies Data;

const createMemoryStore = (initial: Record<string, BrowserPageRecord>) => {
    const pages = new Map<string, BrowserPageRecord>(
        Object.entries(initial).map(([pageId, record]) => [
            pageId,
            {
                pageId,
                draft: record.draft.map((item) => ({ ...item })),
                published: record.published.map((item) => ({ ...item })),
            },
        ])
    );

    const loadPageCalls: string[] = [];
    const calls = { loadPage: loadPageCalls, close: 0 };

    const store: BrowserPageStore = {
        loadPage: async (pageId) => {
            calls.loadPage.push(pageId);
            await Promise.resolve();
            const record = pages.get(pageId);

            return {
                pageId,
                draft: record?.draft.map((item) => ({ ...item })) ?? [],
                published: record?.published.map((item) => ({ ...item })) ?? [],
            };
        },
        saveDraft: async (pageId, draft) => {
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
            await Promise.resolve();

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
            await Promise.resolve();
            pages.set(pageId, { pageId, draft: [], published: [] });
        },
        createAsset: async (blob) => {
            await Promise.resolve();

            return {
                id: "asset-1",
                blob,
                filename: "file",
                contentType: blob.type,
                size: blob.size,
                createdAt: "2026-01-01T00:00:00.000Z",
            } satisfies BrowserAsset;
        },
        getAsset: async () => await Promise.resolve(null),
        deleteAsset: async () => {
            await Promise.resolve();
        },
        close: () => {
            calls.close += 1;
        },
    };

    return { store, calls, pages };
};

const waitForReady = async (binding: BrowserRaurusBinding) => {
    if (binding.getSnapshot().ready) {
        return;
    }

    const { promise, resolve } = Promise.withResolvers<undefined>();

    const unsubscribe = binding.subscribe(() => {
        if (binding.getSnapshot().ready) {
            resolve(undefined);
        }
    });

    await promise;
    unsubscribe();
};

describe(createBrowserRaurusBinding, () => {
    beforeEach(() => {
        window.history.replaceState(null, "", "/");
    });

    afterEach(() => {
        window.history.replaceState(null, "", "/");
    });

    it("reuses the controller for unchanged inputs and updates provider options", async () => {
        const { store, calls } = createMemoryStore({
            "/about": {
                pageId: "/about",
                draft: [],
                published: [text("hero", "About hero")],
            },
        });

        const binding = createBrowserRaurusBinding();
        const notifications: number[] = [];

        binding.subscribe(() => {
            notifications.push(binding.getSnapshot().ready ? 1 : 0);
        });

        binding.sync("/about/", { store, canEdit: false });

        await waitForReady(binding);

        expect(calls.loadPage).toStrictEqual(["/about"]);
        expect(binding.getSnapshot()).toMatchObject({
            ready: true,
            providerKey: "/about:0",
            providerProps: {
                canEdit: false,
                hasAdminSurface: false,
            },
        });
        expect(binding.getSnapshot().placeholders?.get("hero")).toStrictEqual(
            text("hero", "About hero")
        );

        const before = notifications.length;
        binding.sync("/about/", { store, canEdit: true, drawerHint: "Hint" });

        expect(calls.loadPage).toStrictEqual(["/about"]);
        expect(binding.getSnapshot().providerProps.canEdit).toBeTruthy();
        expect(binding.getSnapshot().providerProps.drawerHint).toBe("Hint");
        expect(notifications.length).toBeGreaterThan(before);

        await binding.dispose();

        expect(calls.close).toBe(0);
    });

    it("replaces the controller when the Page changes and remounts on clear", async () => {
        const { store, calls } = createMemoryStore({
            "/": {
                pageId: "/",
                draft: [text("hero", "Home draft")],
                published: [text("hero", "Home")],
            },
            "/about": {
                pageId: "/about",
                draft: [],
                published: [text("hero", "About")],
            },
        });

        const binding = createBrowserRaurusBinding();

        binding.sync("/", { store });
        await waitForReady(binding);

        binding.sync("/about/", { store });
        await waitForReady(binding);

        expect(calls.loadPage).toStrictEqual(["/", "/about"]);
        expect(binding.getSnapshot().providerKey).toBe("/about:0");
        expect(binding.getSnapshot().placeholders?.get("hero")).toStrictEqual(
            text("hero", "About")
        );

        await binding.clear();

        expect(binding.getSnapshot().providerKey).toBe("/about:1");
        expect(calls.loadPage).toStrictEqual(["/", "/about"]);
        expect(binding.getSnapshot().placeholders?.size).toBe(0);

        await binding.dispose();
    });
});
