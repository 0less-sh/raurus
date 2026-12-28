// oxlint-disable vitest/max-expects -- browser integration tests assert storage, Provider, DOM, and asset outcomes together.
import "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";
import {
    createLocaleQualifiedRaurusPagePaths,
    createRaurusTranslator,
    RAURUS_MESSAGE_KEY_ENUM,
} from "@raurus/shared";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { BROWSER_ASSET_URL_PREFIX } from "@/assets/browser-asset-url";
import { normalizeBrowserPageId } from "@/page-id";
import { createIndexedDbBrowserStore } from "@/store/indexeddb-store";
import type { BrowserPageStore } from "@/store/types";

import { connectBrowserRaurus } from "./connect-browser-raurus";
import {
    DEFAULT_BROWSER_DRAWER_HINT,
    BROWSER_IMAGE_TYPE_ENUM,
} from "./constants";
import type {
    ConnectBrowserRaurusOptions,
    BrowserRaurusProviderElement,
    BrowserRaurusSession,
} from "./types";

const PROVIDER_MARKUP = `
    <raurus-provider id="page-provider">
        <raurus-editable id="hero">
            <h1>Authored heading</h1>
        </raurus-editable>
        <raurus-editable id="cover">
            <img src="https://example.com/authored.png" alt="Authored cover" />
        </raurus-editable>
        <raurus-editable id="link">
            <a href="https://example.com">Authored link</a>
        </raurus-editable>
    </raurus-provider>
`;

const mountProvider = () => {
    document.body.innerHTML = PROVIDER_MARKUP;

    const provider =
        document.querySelector<BrowserRaurusProviderElement>("#page-provider");

    if (provider === null) {
        throw new Error("Missing test Raurus Provider.");
    }

    return provider;
};

const getApi = (provider: BrowserRaurusProviderElement) => {
    if (provider.api === undefined) {
        throw new Error("Provider API is not initialized.");
    }

    return provider.api;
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

const waitForDom = async (predicate: () => boolean) => {
    if (predicate()) {
        return;
    }

    const { promise, resolve } = Promise.withResolvers<undefined>();

    const observer = new MutationObserver(() => {
        if (predicate()) {
            observer.disconnect();
            resolve(undefined);
        }
    });

    observer.observe(document.body, {
        attributes: true,
        childList: true,
        subtree: true,
    });

    try {
        await promise;
    } finally {
        observer.disconnect();
    }
};

const readBlobBytes = async (url: string) => {
    const response = await fetch(url);

    return new Uint8Array(await response.arrayBuffer());
};

const emptyStore = () => ({
    loadPage: async () => {
        await Promise.resolve();

        return { pageId: "/", draft: [], published: [] };
    },
    saveDraft: async () => {
        await Promise.resolve();
    },
    publishPage: async () => {
        await Promise.resolve();

        return false;
    },
    clearPage: async () => {
        await Promise.resolve();
    },
    createAsset: async () => {
        await Promise.resolve();
        throw new Error("createAsset not stubbed");
    },
    getAsset: async () => {
        await Promise.resolve();

        return null;
    },
    deleteAsset: async () => {
        await Promise.resolve();
    },
    close: () => {},
});

const imageData = (url: string, alt: string) =>
    ({
        placeholder_id: "cover",
        type: "image",
        url,
        alt,
    }) satisfies Data;

describe(connectBrowserRaurus, () => {
    const sessions: BrowserRaurusSession[] = [];
    const stores: BrowserPageStore[] = [];
    const databaseNames: string[] = [];

    const registerDatabase = () => {
        const name = `raurus-browser-session-test-${crypto.randomUUID()}`;
        databaseNames.push(name);

        return name;
    };

    const connectSession = async (
        overrides: Partial<Omit<ConnectBrowserRaurusOptions, "provider">> = {}
    ) => {
        const provider = mountProvider();
        const errors: Error[] = [];
        let { databaseName } = overrides;

        if (overrides.store === undefined && databaseName === undefined) {
            databaseName = registerDatabase();
        }

        const sessionOptions: ConnectBrowserRaurusOptions = {
            provider,
            pageId: "/",
            debounceMs: 5,
            onError: (error) => {
                errors.push(error);
            },
        };

        if (databaseName !== undefined) {
            sessionOptions.databaseName = databaseName;
        }

        const session = await connectBrowserRaurus({
            ...sessionOptions,
            ...overrides,
        });

        sessions.push(session);

        return { provider, session, errors, databaseName };
    };

    beforeEach(() => {
        sessions.length = 0;
        stores.length = 0;
        databaseNames.length = 0;
        document.body.innerHTML = "";
    });

    afterEach(async () => {
        await Promise.all(
            sessions.splice(0).map(async (session) => {
                await session.disconnect();
            })
        );

        for (const store of stores.splice(0)) {
            store.close();
        }

        await Promise.all(databaseNames.splice(0).map(deleteDatabase));
        document.body.innerHTML = "";
    });

    it("loads stored Published content and assets, and hides admin controls", async () => {
        const databaseName = registerDatabase();
        const seed = createIndexedDbBrowserStore({ databaseName });
        stores.push(seed);

        const asset = await seed.createAsset(
            new Blob(["cover-bytes"], { type: "image/png" }),
            { filename: "cover.png" }
        );

        const placeholders: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Published heading",
            },
            imageData(`${BROWSER_ASSET_URL_PREFIX}${asset.id}`, "Stored cover"),
            {
                placeholder_id: "link",
                type: "link",
                link: "https://raurus.dev",
                text: "Stored link",
            },
        ];

        await seed.saveDraft("/", placeholders);
        await seed.publishPage("/");
        seed.close();

        const { provider, errors } = await connectSession({ databaseName });

        expect(errors).toStrictEqual([]);

        const api = getApi(provider);

        expect(api.getById("hero")).toMatchObject({
            type: "text",
            content: "Published heading",
        });
        expect(document.querySelector("h1")?.textContent).toBe(
            "Published heading"
        );

        const image = document.querySelector("img");
        const imageUrl = image?.getAttribute("src") ?? "";

        expect(imageUrl.startsWith("blob:")).toBeTruthy();
        expect(image?.getAttribute("alt")).toBe("Stored cover");
        await expect(readBlobBytes(imageUrl)).resolves.toStrictEqual(
            new TextEncoder().encode("cover-bytes")
        );
        expect(provider.hasUnpublishedDraft).toBeFalsy();
        expect(provider.getAttribute("publishable")).toBe("false");

        api.setEditMode(true);
        api.select("hero");
        await waitForDom(() => {
            const drawer = document.querySelector<HTMLElement>("raurus-drawer");

            return drawer !== null && drawer.hidden === false;
        });
        const drawer = document.querySelector<HTMLElement>("raurus-drawer");

        if (drawer === null) {
            throw new Error("Missing Drawer.");
        }

        const dashboard = drawer.querySelector<HTMLElement>(
            "[data-raurus-drawer-dashboard]"
        );

        const logout = drawer.querySelector<HTMLElement>(
            "[data-raurus-drawer-logout-form]"
        );

        const hint = drawer.querySelector<HTMLElement>(
            "[data-raurus-drawer-hint]"
        );

        expect({
            dashboardHidden: dashboard?.hidden,
            logoutHidden: logout?.hidden,
            hint: hint?.textContent,
        }).toStrictEqual({
            dashboardHidden: true,
            logoutHidden: true,
            hint: DEFAULT_BROWSER_DRAWER_HINT,
        });
    });

    it("resolves custom Page paths and locale, and applies translated Browser copy", async () => {
        const databaseName = registerDatabase();
        const provider = mountProvider();

        const translator = createRaurusTranslator({
            [RAURUS_MESSAGE_KEY_ENUM.DRAWER_HINT_BROWSER]:
                "Lokaler Entwurf im Browser.",
        });

        const pagePaths = createLocaleQualifiedRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            rewrites: { "/ueber-uns": "/about" },
        });

        window.history.replaceState(null, "", "/docs/de/ueber-uns/");

        try {
            const session = await connectBrowserRaurus({
                provider,
                databaseName,
                debounceMs: 5,
                locale: "de",
                pagePaths,
                translator,
            });

            sessions.push(session);

            expect({
                pageId: session.pageId,
                locale: provider.locale,
                translator: provider.translator === translator,
                drawerHint: provider.drawerHint,
            }).toStrictEqual({
                pageId: "/de/about",
                locale: "de",
                translator: true,
                drawerHint: "Lokaler Entwurf im Browser.",
            });
        } finally {
            window.history.replaceState(null, "", "/");
        }
    });

    it("does not save authored Capture as Draft content", async () => {
        const { provider, session, errors } = await connectSession();

        await expect(session.store.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [],
            published: [],
        });
        expect(provider.hasUnpublishedDraft).toBeFalsy();
        expect(provider.getAttribute("publishable")).toBe("false");
        expect(errors).toStrictEqual([]);
    });

    it("autosaves Draft content and restores it in Edit mode after reload", async () => {
        const databaseName = registerDatabase();
        const baseStore = createIndexedDbBrowserStore({ databaseName });
        const saveStarted = Promise.withResolvers<undefined>();

        stores.push(baseStore);

        const observedStore: BrowserPageStore = {
            ...baseStore,
            saveDraft: async (pageId, draft) => {
                await baseStore.saveDraft(pageId, draft);
                saveStarted.resolve(undefined);
            },
        };

        const { provider, session, errors } = await connectSession({
            databaseName,
            store: observedStore,
        });

        const api = getApi(provider);
        api.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Draft heading",
        });

        expect(provider.saveStatus).toBe("saving");

        await saveStarted.promise;
        await session.flush();

        expect(provider.saveStatus).toBe("saved");

        await expect(session.store.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Draft heading",
                },
            ],
            published: [],
        });
        expect(provider.hasUnpublishedDraft).toBeTruthy();
        expect(provider.getAttribute("publishable")).toBeNull();
        expect(errors).toStrictEqual([]);

        await session.disconnect();

        if (databaseName === undefined) {
            throw new Error("Missing test database name.");
        }

        const providerAfterReload = mountProvider();
        const reloadErrors: Error[] = [];

        const reloaded = await connectBrowserRaurus({
            provider: providerAfterReload,
            databaseName,
            pageId: "/",
            debounceMs: 5,
            onError: (error) => {
                reloadErrors.push(error);
            },
        });

        sessions.push(reloaded);
        const reloadedApi = getApi(providerAfterReload);

        expect(document.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );
        expect(providerAfterReload.hasUnpublishedDraft).toBeTruthy();

        const launcherStatus = providerAfterReload.querySelector<HTMLElement>(
            "[data-raurus-launcher-status]"
        );

        expect({
            hidden: launcherStatus?.hidden,
            text: launcherStatus?.textContent,
        }).toStrictEqual({
            hidden: false,
            text: "Draft saved — publish to go live",
        });

        reloadedApi.setEditMode(true);

        expect(document.querySelector("h1")?.textContent).toBe("Draft heading");
        expect(reloadedApi.getById("hero")).toMatchObject({
            type: "text",
            content: "Draft heading",
        });

        await reloadedApi.exitEditMode();

        expect(document.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );
        expect(reloadErrors).toStrictEqual([]);
    });

    it("publishes saved Draft content and returns false for a no-op", async () => {
        const { provider, session, errors } = await connectSession();
        const api = getApi(provider);
        api.setEditMode(true);
        api.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Published heading",
        });

        await expect(api.requestPublish()).resolves.toBeTruthy();
        expect(provider.saveStatus).toBe("published");
        expect(provider.hasUnpublishedDraft).toBeFalsy();
        await expect(session.store.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published heading",
                },
            ],
            published: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published heading",
                },
            ],
        });
        expect(api.getById("hero")).toMatchObject({
            type: "text",
            content: "Published heading",
        });

        await expect(api.requestPublish()).resolves.toBeFalsy();
        expect(provider.saveStatus).toBe("idle");

        await api.exitEditMode();

        expect(api.getEditMode()).toBeFalsy();
        expect(document.querySelector("h1")?.textContent).toBe(
            "Published heading"
        );
        expect(errors).toStrictEqual([]);
    });

    it("stores uploaded images as IndexedDB blobs and resolves them after reload", async () => {
        const { provider, session, errors, databaseName } =
            await connectSession();

        const api = getApi(provider);
        const originalBytes = new Uint8Array([1, 2, 3, 4]);

        const file = new File([originalBytes], "cover.png", {
            type: BROWSER_IMAGE_TYPE_ENUM.PNG,
        });

        const objectUrl = await api.resolveImage(file);

        expect(objectUrl.startsWith("blob:")).toBeTruthy();

        api.upsertPlaceholder("cover", imageData(objectUrl, "Uploaded cover"));
        await session.flush();

        const stored = await session.store.loadPage("/");
        const [storedCover] = stored.draft;

        if (storedCover?.type !== "image") {
            throw new Error("Expected a stored image Placeholder.");
        }

        expect(
            storedCover.url.startsWith(BROWSER_ASSET_URL_PREFIX)
        ).toBeTruthy();
        expect(storedCover.alt).toBe("Uploaded cover");

        const assetId = storedCover.url.slice(BROWSER_ASSET_URL_PREFIX.length);
        const asset = await session.store.getAsset(assetId);

        expect(asset).toMatchObject({
            filename: "cover.png",
            contentType: "image/png",
            size: 4,
        });
        expect(
            new Uint8Array(
                (await asset?.blob.arrayBuffer()) ?? new ArrayBuffer(0)
            )
        ).toStrictEqual(originalBytes);
        await expect(readBlobBytes(objectUrl)).resolves.toStrictEqual(
            originalBytes
        );
        await expect(api.requestPublish()).resolves.toBeTruthy();

        await session.disconnect();

        if (databaseName === undefined) {
            throw new Error("Missing test database name.");
        }

        const providerAfterReload = mountProvider();
        const reloadErrors: Error[] = [];

        const reloaded = await connectBrowserRaurus({
            provider: providerAfterReload,
            databaseName,
            pageId: "/",
            debounceMs: 5,
            onError: (error) => {
                reloadErrors.push(error);
            },
        });

        sessions.push(reloaded);
        const reloadedApi = getApi(providerAfterReload);
        const reloadedCover = reloadedApi.getById("cover");

        if (reloadedCover?.type !== "image") {
            throw new Error("Expected the Published image after reload.");
        }

        expect(reloadedCover.url.startsWith("blob:")).toBeTruthy();
        expect(reloadedCover.alt).toBe("Uploaded cover");
        await expect(readBlobBytes(reloadedCover.url)).resolves.toStrictEqual(
            originalBytes
        );
        expect(providerAfterReload.hasUnpublishedDraft).toBeFalsy();

        const replacementFile = new File([new Uint8Array([9])], "new.png", {
            type: BROWSER_IMAGE_TYPE_ENUM.PNG,
        });

        const replacementUrl = await reloadedApi.resolveImage(replacementFile);
        reloadedApi.upsertPlaceholder(
            "cover",
            imageData(replacementUrl, "Replaced cover")
        );

        await expect(reloadedApi.requestPublish()).resolves.toBeTruthy();
        await expect(reloaded.store.getAsset(assetId)).resolves.toBeNull();
        expect(reloadErrors).toStrictEqual([]);
        expect(errors).toStrictEqual([]);
    });

    it("rejects unsupported image types and oversized images", async () => {
        const { provider } = await connectSession({ maxAssetBytes: 3 });
        const api = getApi(provider);

        await expect(
            api.resolveImage(
                new File(["<svg/>"], "icon.svg", {
                    type: "image/svg+xml",
                })
            )
        ).rejects.toThrow(/Unsupported image type "image\/svg\+xml"/u);
        await expect(
            api.resolveImage(
                new File([new Uint8Array([1, 2, 3, 4])], "large.png", {
                    type: BROWSER_IMAGE_TYPE_ENUM.PNG,
                })
            )
        ).rejects.toThrow(
            /Image is too large \(4 B\)\. Browser assets must be 3 B or smaller\./u
        );
    });

    it("clears browser content and restores authored HTML", async () => {
        const { provider, session, errors } = await connectSession();
        const api = getApi(provider);

        const objectUrl = await api.resolveImage(
            new File([new Uint8Array([1, 2])], "cover.png", {
                type: BROWSER_IMAGE_TYPE_ENUM.PNG,
            })
        );

        api.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Draft heading",
        });
        api.upsertPlaceholder("cover", imageData(objectUrl, "Cover"));
        await session.flush();

        await expect(api.requestPublish()).resolves.toBeTruthy();

        const stored = await session.store.loadPage("/");

        const storedCover = stored.published.find(
            (item) => item.placeholder_id === "cover"
        );

        if (storedCover?.type !== "image") {
            throw new Error("Expected a published image Placeholder.");
        }

        const assetId = storedCover.url.slice(BROWSER_ASSET_URL_PREFIX.length);

        await expect(session.store.getAsset(assetId)).resolves.not.toBeNull();

        await session.clear();

        await expect(session.store.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [],
            published: [],
        });
        await expect(session.store.getAsset(assetId)).resolves.toBeNull();
        expect(document.querySelector("h1")?.textContent).toBe(
            "Authored heading"
        );
        expect(document.querySelector("img")?.getAttribute("src")).toContain(
            "authored.png"
        );
        expect(provider.hasUnpublishedDraft).toBeFalsy();
        expect(provider.getAttribute("publishable")).toBe("false");
        expect(provider.saveStatus).toBe("idle");
        expect(errors).toStrictEqual([]);
    });

    it("surfaces load and save failures without dropping dirty edits", async () => {
        let failSave = true;

        const store: BrowserPageStore = {
            ...emptyStore(),
            loadPage: async () => {
                await Promise.resolve();
                throw new Error("load failed");
            },
            saveDraft: async () => {
                await Promise.resolve();

                if (failSave) {
                    throw new Error("save failed");
                }
            },
        };

        const { provider, session, errors } = await connectSession({ store });

        expect(errors.map((error) => error.message)).toStrictEqual([
            "load failed",
        ]);

        const api = getApi(provider);
        api.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Unsaved heading",
        });

        await expect(session.flush()).rejects.toThrow("save failed");
        expect(provider.saveStatus).toBe("error");
        expect(errors.map((error) => error.message)).toStrictEqual([
            "load failed",
            "save failed",
        ]);
        expect(provider.hasUnpublishedDraft).toBeFalsy();
        expect(provider.getAttribute("publishable")).toBe("false");

        failSave = false;
        await session.flush();

        expect(provider.saveStatus).toBe("saved");
        expect(provider.hasUnpublishedDraft).toBeTruthy();
        expect(provider.getAttribute("publishable")).toBeNull();
    });

    it("rejects unsupported URL schemes on save and keeps dirty state", async () => {
        const { provider, session, errors } = await connectSession();
        const api = getApi(provider);
        api.upsertPlaceholder("link", {
            placeholder_id: "link",
            type: "link",
            // oxlint-disable-next-line eslint/no-script-url -- validates unsafe link scheme rejection.
            link: "javascript:alert(1)",
            text: "Bad link",
        });

        await expect(session.flush()).rejects.toThrow(
            /Link URL scheme "javascript" is not supported/u
        );
        expect(provider.saveStatus).toBe("error");
        expect(provider.hasUnpublishedDraft).toBeFalsy();
        await expect(session.store.loadPage("/")).resolves.toStrictEqual({
            pageId: "/",
            draft: [],
            published: [],
        });
        expect(errors).toHaveLength(1);
        expect(errors[0]?.message).toMatch(
            /Link URL scheme "javascript" is not supported/u
        );
    });

    it("normalizes Page pathnames", () => {
        expect(normalizeBrowserPageId("/")).toBe("/");
        expect(normalizeBrowserPageId("about/")).toBe("/about");
        expect(normalizeBrowserPageId("/docs///")).toBe("/docs");
        expect(normalizeBrowserPageId("/hello%20world/")).toBe("/hello world");
    });
});
