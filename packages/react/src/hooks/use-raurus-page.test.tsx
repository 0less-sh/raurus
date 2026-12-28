import {
    createLocaleQualifiedRaurusPagePaths,
    createRaurusTranslator,
    RAURUS_MESSAGE_KEY_ENUM,
} from "@raurus/shared";
import { act, createElement } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import {
    RaurusEditable,
    RaurusPageProvider,
    useRaurus,
    useRaurusPage,
} from "../index";
import type {
    Data,
    RaurusContextValue,
    RaurusPageSnapshot,
    UseRaurusPageOptions,
    UseRaurusPageResult,
} from "../index";
import { isJsonValue, isRecord, isString } from "../type-guards";
import type { JsonValue } from "../type-guards";

const requestUrl = (input: RequestInfo | URL) => {
    if (isString(input)) {
        return input;
    }

    if (input instanceof URL) {
        return input.href;
    }

    return input.url;
};

const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
};

const waitTick = async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    setTimeout(() => {
        resolve(undefined);
    }, 0);
    await promise;
};

const settle = async () => {
    await act(async () => {
        await waitTick();
        await flush();
    });
};

interface TestPublishResponse {
    pageId: string;
    placeholders: readonly Data[] | readonly JsonValue[];
    revision?: number;
    publishedAt?: string | null;
    published?: boolean | string;
}

type JsonResponseBody =
    | JsonValue
    | Data
    | readonly Data[]
    | TestPublishResponse;

const jsonResponse = (body: JsonResponseBody) =>
    Response.json(body, {
        headers: { "content-type": "application/json" },
    });

const parseJsonBody = (body: BodyInit | null | undefined) => {
    const raw = isString(body) ? body : "{}";
    const parsed: unknown = JSON.parse(raw);

    if (!isJsonValue(parsed)) {
        throw new Error("Invalid JSON body");
    }

    return parsed;
};

const parseSavedPlaceholder: (
    body: BodyInit | null | undefined,
    placeholderId?: string
) => Data = (body, placeholderId = "hero") => {
    const parsed = parseJsonBody(body);

    if (!isRecord(parsed) || !isString(parsed["content"])) {
        throw new Error("Invalid saved placeholder body");
    }

    return {
        placeholder_id: placeholderId,
        type: "text",
        content: parsed["content"],
    };
};

const createAboutSnapshot: () => RaurusPageSnapshot = () => ({
    pageId: "/about",
    placeholders: [
        {
            placeholder_id: "hero",
            type: "text",
            content: "Published hero",
        },
        {
            placeholder_id: "subtitle",
            type: "text",
            content: "Published subtitle",
        },
    ],
    canEdit: true,
    hasUnpublishedDraft: true,
});

const emptyDraftFetcher = async (input: RequestInfo | URL) => {
    await Promise.resolve();
    const url = requestUrl(input);

    if (url === "/_raurus/api/pages/%2Fabout") {
        return jsonResponse({ pageId: "/about", placeholders: [] });
    }

    if (url === "/_raurus/api/pages/%2Fabout/draft") {
        return jsonResponse({ pageId: "/about", placeholders: [] });
    }

    if (url === "/_raurus/session") {
        return jsonResponse({ authenticated: true, canEdit: true });
    }

    return new Response(null, { status: 404 });
};

const createFetcher = (state: { loggedOut: boolean }) => {
    const requests: string[] = [];

    const fetcher = async (input: RequestInfo | URL) => {
        await Promise.resolve();
        const url = requestUrl(input);

        requests.push(url);

        if (url.startsWith("/_raurus/api/pages/")) {
            const pageId = decodeURIComponent(
                url.slice("/_raurus/api/pages/".length)
            );

            return jsonResponse({ pageId, placeholders: [] });
        }

        if (url === "/_raurus/session") {
            const canEdit = !state.loggedOut;

            return jsonResponse({ authenticated: canEdit, canEdit });
        }

        return new Response(null, { status: 404 });
    };

    return { fetcher, requests };
};

describe("useRaurusPage session revalidation", () => {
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
        await settle();
        await settle();
        await settle();

        return container;
    };

    beforeEach(() => {
        Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
        document.body.innerHTML = "";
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

        document.body.innerHTML = "";
    });

    it("exits edit mode when focus reveals the owner was logged out in another tab", async () => {
        const state = { loggedOut: false };
        const { fetcher, requests } = createFetcher(state);
        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        act(() => {
            window.history.replaceState(null, "", "/about");
        });

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await act(async () => {
            const launcher = container.querySelector<HTMLButtonElement>(
                "[data-raurus-launcher] button"
            );

            launcher?.click();
            await flush();
        });

        expect(context?.getEditMode()).toBeTruthy();

        state.loggedOut = true;
        await act(async () => {
            window.dispatchEvent(new Event("focus"));
            await flush();
        });
        await settle();
        await settle();

        expect(
            requests.filter((url) => url === "/_raurus/session")
        ).toHaveLength(2);
        expect({
            canEdit: context?.state.canEdit,
            editMode: context?.getEditMode(),
            drawerExists:
                container.querySelector("[data-raurus-drawer]") !== null,
            launcherExists:
                container.querySelector("[data-raurus-launcher]") !== null,
        }).toStrictEqual({
            canEdit: false,
            editMode: false,
            drawerExists: false,
            launcherExists: false,
        });
    });

    it("uses the current pathname as the pageId", async () => {
        const state = { loggedOut: false };
        const { fetcher, requests } = createFetcher(state);
        const { history } = window;

        act(() => {
            history.replaceState(null, "", "/");
        });

        await mount(
            <RaurusPageProvider fetcher={fetcher}>
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        expect(requests).toContain("/_raurus/api/pages/%2F");

        requests.length = 0;
        await act(async () => {
            history.pushState(null, "", "/about/");
            await flush();
        });
        await settle();
        await settle();

        expect(requests).toContain("/_raurus/api/pages/%2Fabout");

        act(() => {
            history.replaceState(null, "", "/");
        });
    });
});

describe("useRaurusPage path and locale integration", () => {
    it("resolves localized Page ids through pagePaths and forwards translator and locale", async () => {
        const state = { loggedOut: false };
        const { fetcher, requests } = createFetcher(state);

        const pagePaths = createLocaleQualifiedRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            defaultLocale: "en",
            localePrefix: "as-needed",
            rewrites: { "/ueber-uns": "/about" },
        });

        const translator = createRaurusTranslator({
            [RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE]: "Seite bearbeiten",
        });

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        window.history.replaceState(null, "", "/docs/de/ueber-uns/");
        const container = document.createElement("div");
        document.body.append(container);
        const current = createRoot(container);

        try {
            await act(async () => {
                current.render(
                    <RaurusPageProvider
                        fetcher={fetcher}
                        locale="de"
                        pagePaths={pagePaths}
                        translator={translator}
                    >
                        <Capture />
                        <RaurusEditable id="hero">
                            <h1>Welcome</h1>
                        </RaurusEditable>
                    </RaurusPageProvider>
                );
                await flush();
            });
            await settle();
            await settle();
            await settle();

            expect(requests).toContain("/_raurus/api/pages/%2Fde%2Fabout");
            expect(context?.state.locale).toBe("de");
            expect(context?.state.translator).toBe(translator);
            expect(
                document.querySelector("[data-raurus-launcher-button]")
                    ?.textContent
            ).toBe("Seite bearbeiten");
        } finally {
            await act(async () => {
                current.unmount();
                await flush();
            });
            document.body.innerHTML = "";
            window.history.replaceState(null, "", "/");
        }
    });
});

describe("useRaurusPage snapshots, drafts, and publish", () => {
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
        await settle();
        await settle();

        return container;
    };

    beforeEach(() => {
        Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
        document.body.innerHTML = "";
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

        document.body.innerHTML = "";
    });

    const mountHook = async (options: UseRaurusPageOptions) => {
        let latest: UseRaurusPageResult | undefined;

        const Harness = () => {
            latest = useRaurusPage(options);

            return null;
        };

        await mount(<Harness />);

        return {
            read: () => {
                if (latest === undefined) {
                    throw new Error("Missing hook result");
                }

                return latest;
            },
        };
    };

    it("seeds from an SSR snapshot, loads drafts in edit mode, publishes, and reloads published on exit", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];
        const puts: unknown[] = [];
        let published = "Published";
        let draft = "Draft";

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            requests.push(url);

            if (url === "/_raurus/api/pages/%2Fabout") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: published,
                        },
                    ],
                });
            }

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: draft,
                        },
                    ],
                });
            }

            if (url.includes("/placeholders/hero") && init?.method === "PUT") {
                const body = parseJsonBody(init.body);

                puts.push(body);

                if (isRecord(body) && isString(body["content"])) {
                    draft = body["content"];
                }

                return jsonResponse(body);
            }

            if (url.endsWith("/publish") && init?.method === "POST") {
                published = draft;

                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: published,
                        },
                    ],
                    revision: 1,
                    publishedAt: "2026-12-21T00:00:00.000Z",
                    published: true,
                });
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: true, canEdit: true });
            }

            return new Response(null, { status: 404 });
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published",
                },
            ],
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher} initialSnapshot={snapshot}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Fallback</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");

        expect({
            requests,
            heading: heading?.textContent,
        }).toStrictEqual({ requests: [], heading: "Published" });

        await act(async () => {
            context?.setEditMode(true);
            await flush();
        });
        await settle();
        await settle();

        expect({
            draftRequested: requests.includes(
                "/_raurus/api/pages/%2Fabout/draft"
            ),
            heading: heading?.textContent,
        }).toStrictEqual({ draftRequested: true, heading: "Draft" });

        await act(async () => {
            context?.upsertPlaceholder(
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited",
                },
                "imperative"
            );
            await flush();
        });

        expect(heading?.textContent).toBe("Edited");

        await act(async () => {
            await context?.requestPublish();
            await flush();
        });
        await settle();
        await settle();

        const publishedState = {
            puts,
            publishRequested: requests.some(
                (url) => url.endsWith("/publish") && url.includes("%2Fabout")
            ),
        };

        expect(publishedState).toStrictEqual({
            puts: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited",
                },
            ],
            publishRequested: true,
        });

        await act(async () => {
            await context?.exitEditMode();
            await flush();
        });
        await settle();
        await settle();

        expect({
            heading: heading?.textContent,
            publishedReloaded: requests.filter(
                (url) => url === "/_raurus/api/pages/%2Fabout"
            ).length,
        }).toMatchObject({
            heading: "Edited",
            publishedReloaded: 1,
        });
    });

    it("preserves edits made while the Draft is loading", async () => {
        window.history.replaceState(null, "", "/about");
        const draftResponse = Promise.withResolvers<Response>();
        let draftRequested = false;

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                draftRequested = true;

                return await draftResponse.promise;
            }

            if (url.includes("/placeholders/") && init?.method === "PUT") {
                return jsonResponse(parseJsonBody(init.body));
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: true, canEdit: true });
            }

            return new Response(null, { status: 404 });
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published hero",
                },
                {
                    placeholder_id: "subtitle",
                    type: "text",
                    content: "Published subtitle",
                },
            ],
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusPageProvider
                debounceMs={1000}
                fetcher={fetcher}
                initialSnapshot={snapshot}
            >
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Authored hero</h1>
                </RaurusEditable>
                <RaurusEditable id="subtitle">
                    <p>Authored subtitle</p>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");
        const subtitle = container.querySelector<HTMLElement>("p");

        if (!heading || !subtitle) {
            throw new Error("Missing editable elements");
        }

        await act(async () => {
            context?.setEditMode(true);
            await flush();
        });

        expect(draftRequested).toBeTruthy();

        await act(async () => {
            context?.upsertPlaceholder(
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited while loading",
                },
                "imperative"
            );
            await flush();
        });

        expect(heading.textContent).toBe("Edited while loading");

        await act(async () => {
            draftResponse.resolve(
                jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Saved draft hero",
                        },
                        {
                            placeholder_id: "subtitle",
                            type: "text",
                            content: "Saved draft subtitle",
                        },
                    ],
                })
            );
            await flush();
        });
        await settle();
        await settle();

        expect({
            heading: heading.textContent,
            subtitle: subtitle.textContent,
            saveStatus: context?.state.saveStatus,
        }).toStrictEqual({
            heading: "Edited while loading",
            subtitle: "Saved draft subtitle",
            saveStatus: "saving",
        });
    });

    it("preserves Draft tracking when re-rendered with an equivalent snapshot object", async () => {
        window.history.replaceState(null, "", "/about");
        const pagePath = "/_raurus/api/pages/%2Fabout";

        let draft: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Draft hero",
            },
            {
                placeholder_id: "subtitle",
                type: "text",
                content: "Published subtitle",
            },
        ];

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === `${pagePath}/draft`) {
                return jsonResponse({ pageId: "/about", placeholders: draft });
            }

            if (
                url === `${pagePath}/placeholders/subtitle` &&
                init?.method === "PUT"
            ) {
                const body = parseSavedPlaceholder(init.body, "subtitle");
                draft = draft.map((item) =>
                    item.placeholder_id === "subtitle" ? body : item
                );

                return jsonResponse(body);
            }

            return new Response(null, { status: 404 });
        };

        const tree = (snapshot: RaurusPageSnapshot) => (
            <RaurusPageProvider fetcher={fetcher} initialSnapshot={snapshot}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Hero authored</h1>
                </RaurusEditable>
                <RaurusEditable id="subtitle">
                    <p>Subtitle authored</p>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const container = await mount(tree(createAboutSnapshot()));
        const heading = container.querySelector<HTMLElement>("h1");
        const subtitle = container.querySelector<HTMLElement>("p");

        if (!heading || !subtitle) {
            throw new Error("Missing editable elements");
        }

        await act(async () => {
            context?.setEditMode(true);
            await flush();
        });
        await settle();
        await settle();

        expect({
            heading: heading.textContent,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
        }).toStrictEqual({
            heading: "Draft hero",
            hasUnpublishedDraft: true,
        });

        await act(async () => {
            root?.render(tree(createAboutSnapshot()));
            await flush();
        });
        await settle();

        expect({
            heading: heading.textContent,
            subtitle: subtitle.textContent,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
        }).toStrictEqual({
            heading: "Draft hero",
            subtitle: "Published subtitle",
            hasUnpublishedDraft: true,
        });

        await act(async () => {
            context?.upsertPlaceholder(
                "subtitle",
                {
                    placeholder_id: "subtitle",
                    type: "text",
                    content: "Temporary",
                },
                "imperative"
            );
            await flush();
        });
        await act(async () => {
            await context?.requestSave("button");
            await flush();
        });
        await settle();
        await act(async () => {
            context?.upsertPlaceholder(
                "subtitle",
                {
                    placeholder_id: "subtitle",
                    type: "text",
                    content: "Published subtitle",
                },
                "imperative"
            );
            await flush();
        });
        await act(async () => {
            await context?.requestSave("button");
            await flush();
        });
        await settle();

        expect({
            heading: heading.textContent,
            subtitle: subtitle.textContent,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
        }).toStrictEqual({
            heading: "Draft hero",
            subtitle: "Published subtitle",
            hasUnpublishedDraft: true,
        });
    });

    it("seeds from a snapshot when an explicit pageId matches on a non-root route", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];

        const fetcher = async (input: RequestInfo | URL) => {
            await Promise.resolve();
            const url = requestUrl(input);

            requests.push(url);

            return jsonResponse({ authenticated: true, canEdit: true });
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Snapshot",
                },
            ],
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        const container = await mount(
            <RaurusPageProvider
                fetcher={fetcher}
                pageId="/about"
                initialSnapshot={snapshot}
            >
                <RaurusEditable id="hero">
                    <h1>Fallback</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        expect(requests).toStrictEqual([]);
        expect(container.querySelector<HTMLElement>("h1")?.textContent).toBe(
            "Snapshot"
        );
    });

    it("keeps authored image placeholders editable when the draft has no saved entry", async () => {
        window.history.replaceState(null, "", "/about");
        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusPageProvider fetcher={emptyDraftFetcher}>
                <Capture />
                <RaurusEditable id="cover">
                    {createElement("img", {
                        alt: "Cover",
                        src: "https://cdn.example/cover.png",
                    })}
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await act(async () => {
            api?.setEditMode(true);
            await flush();
        });
        await settle();
        await settle();

        const image = container.querySelector<HTMLElement>("img");

        if (!image) {
            throw new Error("Missing editable image");
        }

        await act(async () => {
            image.click();
            await flush();
        });

        const drawer = container.querySelector<HTMLElement>(
            "[data-raurus-drawer]"
        );

        expect({
            form: drawer?.querySelector('[data-raurus-form="image"]') !== null,
            header: drawer?.querySelector("[data-raurus-drawer-type]")
                ?.textContent,
            placeholder: api?.getById("cover"),
        }).toStrictEqual({
            form: true,
            header: "image",
            placeholder: {
                placeholder_id: "cover",
                type: "image",
                url: "https://cdn.example/cover.png",
                alt: "Cover",
            },
        });
    });

    it("discards a mismatched snapshot and falls back to client fetch", async () => {
        window.history.replaceState(null, "", "/about");
        const { fetcher, requests } = createFetcher({ loggedOut: false });

        const snapshot: RaurusPageSnapshot = {
            pageId: "/home",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Snapshot",
                },
            ],
            canEdit: true,
        };

        await mount(
            <RaurusPageProvider
                fetcher={fetcher}
                pageId="/about"
                initialSnapshot={snapshot}
            >
                <RaurusEditable id="hero">
                    <h1>Fallback</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        expect(requests).toContain("/_raurus/api/pages/%2Fabout");
        expect(requests).toContain("/_raurus/session");
    });

    it("keeps capture and selection out of saves and disables publish when nothing is stored", async () => {
        window.history.replaceState(null, "", "/about");
        const writes: string[] = [];

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (init?.method !== undefined && init.method !== "GET") {
                writes.push(`${init.method} ${url}`);
            }

            if (url === "/_raurus/api/pages/%2Fabout") {
                return jsonResponse({ pageId: "/about", placeholders: [] });
            }

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({ pageId: "/about", placeholders: [] });
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: true, canEdit: true });
            }

            return new Response(null, { status: 404 });
        };

        const dirtyStates: boolean[] = [];
        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusPageProvider
                fetcher={fetcher}
                onDirtyChange={(value) => {
                    dirtyStates.push(value);
                }}
            >
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await act(async () => {
            container
                .querySelector<HTMLButtonElement>(
                    "[data-raurus-launcher] button"
                )
                ?.click();
            await flush();
        });
        await settle();
        await settle();

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        expect({
            heading: heading.textContent,
            captured: context?.getById("hero"),
            saveStatus: context?.state.saveStatus,
        }).toStrictEqual({
            heading: "Welcome",
            captured: {
                placeholder_id: "hero",
                type: "text",
                content: "Welcome",
            },
            saveStatus: "idle",
        });

        await act(async () => {
            heading.click();
            await flush();
        });

        const publish = container.querySelector<HTMLButtonElement>(
            "[data-raurus-publish]"
        );

        if (!publish) {
            throw new TypeError("Missing publish button");
        }

        expect({
            dirtyStates,
            disabled: publish.disabled,
            title: publish.title,
            status: container.querySelector("[data-raurus-save-status]")
                ?.textContent,
            writes,
        }).toStrictEqual({
            dirtyStates: dirtyStates.map(() => false),
            disabled: true,
            title: "Nothing to publish yet",
            status: "Nothing to publish yet",
            writes: [],
        });
    });

    it("shows a saved-draft cue after leaving edit mode and re-enters the saved draft", async () => {
        window.history.replaceState(null, "", "/about");

        let draft: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Published",
            },
        ];

        let published: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Published",
            },
        ];

        let revision = 1;
        let publishedAt = "2026-12-21T00:00:00.000Z";
        const requests: string[] = [];

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);
            requests.push(`${init?.method ?? "GET"} ${url}`);

            if (url === "/_raurus/api/pages/%2Fabout") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: published,
                });
            }

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: draft,
                });
            }

            if (
                url === "/_raurus/api/pages/%2Fabout/placeholders/hero" &&
                init?.method === "PUT"
            ) {
                const body = parseJsonBody(init.body);

                if (isRecord(body) && isString(body["content"])) {
                    draft = [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: body["content"],
                        },
                    ];
                }

                return jsonResponse(body);
            }

            if (
                url === "/_raurus/api/pages/%2Fabout/publish" &&
                init?.method === "POST"
            ) {
                const unchanged =
                    JSON.stringify(draft) === JSON.stringify(published);

                if (!unchanged) {
                    published = structuredClone(draft);
                    revision += 1;
                    publishedAt = "2026-12-22T00:00:00.000Z";
                }

                return jsonResponse({
                    pageId: "/about",
                    placeholders: published,
                    revision,
                    publishedAt,
                    published: !unchanged,
                });
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: true, canEdit: true });
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Published</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        const readLauncherStatus = () => {
            const status = container.querySelector<HTMLElement>(
                "[data-raurus-launcher-status]"
            );

            if (!status) {
                throw new TypeError("Missing launcher status");
            }

            return { hidden: status.hidden, text: status.textContent };
        };

        const clickLauncher = async () => {
            await act(async () => {
                container
                    .querySelector<HTMLButtonElement>(
                        "[data-raurus-launcher] button"
                    )
                    ?.click();
                await flush();
            });
            await settle();
            await settle();
        };

        await clickLauncher();
        await act(async () => {
            heading.click();
            await flush();
        });

        const publish = container.querySelector<HTMLButtonElement>(
            "[data-raurus-publish]"
        );

        if (!publish) {
            throw new TypeError("Missing publish button");
        }

        expect({
            heading: heading.textContent,
            disabled: publish.disabled,
        }).toStrictEqual({ heading: "Published", disabled: true });

        await act(async () => {
            context?.upsertPlaceholder(
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited",
                },
                "imperative"
            );
            await flush();
        });
        await act(async () => {
            await context?.requestSave("button");
            await flush();
        });
        await settle();

        expect({
            heading: heading.textContent,
            disabled: publish.disabled,
            status: context?.state.saveStatus,
        }).toStrictEqual({
            heading: "Edited",
            disabled: false,
            status: "saved",
        });

        await act(async () => {
            await context?.exitEditMode();
            await flush();
        });
        await settle();
        await settle();

        const cue = readLauncherStatus();

        expect({
            heading: heading.textContent,
            cue,
        }).toStrictEqual({
            heading: "Published",
            cue: {
                hidden: false,
                text: "Draft saved — publish to go live",
            },
        });

        await clickLauncher();

        const publishAgain = container.querySelector<HTMLButtonElement>(
            "[data-raurus-publish]"
        );

        if (!publishAgain) {
            throw new TypeError("Missing publish button");
        }

        expect({
            heading: heading.textContent,
            disabled: publishAgain.disabled,
        }).toStrictEqual({ heading: "Edited", disabled: false });

        await act(async () => {
            publishAgain?.click();
            await flush();
        });
        await settle();
        await settle();

        const publishedStatus = container.querySelector(
            "[data-raurus-save-status]"
        )?.textContent;

        const publishDisabledAfterPublish = publishAgain.disabled;

        await act(async () => {
            await context?.exitEditMode();
            await flush();
        });
        await settle();
        await settle();

        expect({
            heading: heading.textContent,
            cue: readLauncherStatus(),
            publishedStatus,
            publishDisabledAfterPublish,
            writes: requests.filter((entry) => entry.startsWith("PUT ")),
            publishes: requests.filter((entry) => entry.startsWith("POST ")),
        }).toStrictEqual({
            heading: "Edited",
            cue: { hidden: true, text: "" },
            publishedStatus: "Published",
            publishDisabledAfterPublish: true,
            writes: ["PUT /_raurus/api/pages/%2Fabout/placeholders/hero"],
            publishes: ["POST /_raurus/api/pages/%2Fabout/publish"],
        });
    });

    it("restores authored defaults for authored-only overrides after exiting edit mode", async () => {
        window.history.replaceState(null, "", "/about");

        const publishedSubtitle: Data = {
            placeholder_id: "subtitle",
            type: "text",
            content: "Published subtitle",
        };

        const published: Data[] = [publishedSubtitle];
        let draft: Data[] = [publishedSubtitle];

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === "/_raurus/api/pages/%2Fabout") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: published,
                });
            }

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({ pageId: "/about", placeholders: draft });
            }

            if (
                url === "/_raurus/api/pages/%2Fabout/placeholders/hero" &&
                init?.method === "PUT"
            ) {
                const body = parseSavedPlaceholder(init.body);
                draft = [publishedSubtitle, body];

                return jsonResponse(body);
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: true, canEdit: true });
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: published,
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher} initialSnapshot={snapshot}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
                <RaurusEditable id="subtitle">
                    <p>Authored subtitle</p>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");
        const subtitle = container.querySelector<HTMLElement>("p");

        if (!heading || !subtitle) {
            throw new Error("Missing editable elements");
        }

        expect({
            heading: heading.textContent,
            subtitle: subtitle.textContent,
        }).toStrictEqual({
            heading: "Welcome",
            subtitle: "Published subtitle",
        });

        await act(async () => {
            context?.setEditMode(true);
            await flush();
        });
        await settle();
        await settle();
        await act(async () => {
            context?.upsertPlaceholder(
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited",
                },
                "imperative"
            );
            await flush();
        });
        await act(async () => {
            await context?.requestSave("button");
            await flush();
        });
        await settle();

        expect({
            heading: heading.textContent,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
        }).toStrictEqual({
            heading: "Edited",
            hasUnpublishedDraft: true,
            publishable: true,
        });

        await act(async () => {
            await context?.exitEditMode();
            await flush();
        });
        await settle();
        await settle();
        await settle();

        const status = container.querySelector<HTMLElement>(
            "[data-raurus-launcher-status]"
        );

        expect({
            heading: heading.textContent,
            subtitle: subtitle.textContent,
            hero: context?.getById("hero"),
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            cueHidden: status?.hidden,
            cueText: status?.textContent,
        }).toStrictEqual({
            heading: "Welcome",
            subtitle: "Published subtitle",
            hero: {
                placeholder_id: "hero",
                type: "text",
                content: "Welcome",
            },
            hasUnpublishedDraft: true,
            publishable: true,
            cueHidden: false,
            cueText: "Draft saved — publish to go live",
        });

        await act(async () => {
            container
                .querySelector<HTMLButtonElement>(
                    "[data-raurus-launcher] button"
                )
                ?.click();
            await flush();
        });
        await settle();
        await settle();

        expect(heading.textContent).toBe("Edited");
    });

    it("treats an empty-page publish response as a no-op", async () => {
        window.history.replaceState(null, "", "/about");
        const pagePath = "/_raurus/api/pages/%2Fabout";

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === pagePath) {
                return jsonResponse({ pageId: "/about", placeholders: [] });
            }

            if (url === `${pagePath}/draft`) {
                return jsonResponse({ pageId: "/about", placeholders: [] });
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: true, canEdit: true });
            }

            if (url === `${pagePath}/publish` && init?.method === "POST") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [],
                    revision: 0,
                    publishedAt: null,
                    published: false,
                });
            }

            return new Response(null, { status: 404 });
        };

        const page = await mountHook({ fetcher, pageId: "/about" });
        let result = true;
        await act(async () => {
            result = await page.read().handlePublish();
            await flush();
        });
        await settle();

        expect({
            result,
            saveStatus: page.read().saveStatus,
            hasUnpublishedDraft: page.read().hasUnpublishedDraft,
            isDirty: page.read().isDirty,
            initialPlaceholders:
                page.read().initialPlaceholders === null
                    ? null
                    : [...(page.read().initialPlaceholders?.keys() ?? [])],
        }).toStrictEqual({
            result: false,
            saveStatus: "idle",
            hasUnpublishedDraft: false,
            isDirty: false,
            initialPlaceholders: [],
        });
    });

    it("treats an unchanged non-empty publish response as a no-op", async () => {
        window.history.replaceState(null, "", "/about");

        const placeholders: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Published",
            },
        ];

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === "/_raurus/api/pages/%2Fabout") {
                return jsonResponse({ pageId: "/about", placeholders });
            }

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({ pageId: "/about", placeholders });
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: true, canEdit: true });
            }

            if (
                url === "/_raurus/api/pages/%2Fabout/publish" &&
                init?.method === "POST"
            ) {
                return jsonResponse({
                    pageId: "/about",
                    placeholders,
                    revision: 1,
                    publishedAt: "2026-12-21T00:00:00.000Z",
                    published: false,
                });
            }

            return new Response(null, { status: 404 });
        };

        const page = await mountHook({ fetcher, pageId: "/about" });
        let result = true;
        await act(async () => {
            result = await page.read().handlePublish();
            await flush();
        });
        await settle();

        expect({
            result,
            saveStatus: page.read().saveStatus,
            hasUnpublishedDraft: page.read().hasUnpublishedDraft,
            publishable: !page.read().isDirty,
        }).toStrictEqual({
            result: false,
            saveStatus: "idle",
            hasUnpublishedDraft: false,
            publishable: true,
        });
    });

    it("accepts a strictly valid written publish response", async () => {
        window.history.replaceState(null, "", "/about");

        const published: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Published",
            },
        ];

        const draft: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Edited",
            },
        ];

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (
                url === "/_raurus/api/pages/%2Fabout/publish" &&
                init?.method === "POST"
            ) {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: draft,
                    revision: 2,
                    publishedAt: "2026-12-22T00:00:00.000Z",
                    published: true,
                });
            }

            return new Response(null, { status: 404 });
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: published,
            canEdit: true,
            hasUnpublishedDraft: true,
        };

        const page = await mountHook({
            fetcher,
            pageId: "/about",
            initialSnapshot: snapshot,
        });

        let result = false;
        await act(async () => {
            result = await page.read().handlePublish();
            await flush();
        });
        await settle();

        expect({
            result,
            saveStatus: page.read().saveStatus,
            hasUnpublishedDraft: page.read().hasUnpublishedDraft,
            isDirty: page.read().isDirty,
        }).toStrictEqual({
            result: true,
            saveStatus: "published",
            hasUnpublishedDraft: false,
            isDirty: false,
        });
    });

    it("rejects malformed publish responses without clearing unpublished draft state", async () => {
        window.history.replaceState(null, "", "/about");
        let publishResponse: (() => Response) | null = null;

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (
                url === "/_raurus/api/pages/%2Fabout/publish" &&
                init?.method === "POST"
            ) {
                return (
                    publishResponse?.() ?? new Response(null, { status: 404 })
                );
            }

            return new Response(null, { status: 404 });
        };

        const placeholders: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Published",
            },
        ];

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders,
            canEdit: true,
            hasUnpublishedDraft: true,
        };

        const page = await mountHook({
            fetcher,
            pageId: "/about",
            initialSnapshot: snapshot,
        });

        const cases: (readonly [string, () => Response])[] = [
            ["non-json", () => new Response("not json", { status: 200 })],
            [
                "missing published",
                () =>
                    jsonResponse({
                        pageId: "/about",
                        placeholders,
                        revision: 2,
                        publishedAt: "2026-12-22T00:00:00.000Z",
                    }),
            ],
            [
                "non-boolean published",
                () =>
                    jsonResponse({
                        pageId: "/about",
                        placeholders,
                        revision: 2,
                        publishedAt: "2026-12-22T00:00:00.000Z",
                        published: "true",
                    }),
            ],
            [
                "missing placeholders",
                () =>
                    jsonResponse({
                        pageId: "/about",
                        revision: 2,
                        publishedAt: null,
                        published: true,
                    }),
            ],
            [
                "invalid placeholder",
                () =>
                    jsonResponse({
                        pageId: "/about",
                        placeholders: [
                            { placeholder_id: "hero", type: "text" },
                        ],
                        revision: 2,
                        publishedAt: null,
                        published: true,
                    }),
            ],
        ];

        for (const [name, createResponse] of cases) {
            publishResponse = createResponse;
            // oxlint-disable-next-line eslint/no-await-in-loop -- cases share one mounted hook and response queue
            await act(async () => {
                await expect(page.read().handlePublish()).rejects.toThrow(
                    "The publish response is not valid."
                );

                await flush();
            });
            // oxlint-disable-next-line eslint/no-await-in-loop -- cases share one mounted hook and response queue
            await settle();

            expect({
                name,
                saveStatus: page.read().saveStatus,
                hasUnpublishedDraft: page.read().hasUnpublishedDraft,
                isDirty: page.read().isDirty,
            }).toStrictEqual({
                name,
                saveStatus: "idle",
                hasUnpublishedDraft: true,
                isDirty: false,
            });
        }
    });

    it("keeps a saved draft unpublished when the publish response is malformed", async () => {
        window.history.replaceState(null, "", "/about");

        const publishedPlaceholder: Data = {
            placeholder_id: "hero",
            type: "text",
            content: "Published",
        };

        const published: Data[] = [publishedPlaceholder];
        let draft: Data[] = [publishedPlaceholder];

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === "/_raurus/api/pages/%2Fabout") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: published,
                });
            }

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({ pageId: "/about", placeholders: draft });
            }

            if (
                url === "/_raurus/api/pages/%2Fabout/placeholders/hero" &&
                init?.method === "PUT"
            ) {
                const body = parseSavedPlaceholder(init.body);
                draft = [body];

                return jsonResponse(body);
            }

            if (
                url === "/_raurus/api/pages/%2Fabout/publish" &&
                init?.method === "POST"
            ) {
                return jsonResponse({
                    pageId: "/about",
                    revision: 99,
                    publishedAt: "2026-12-23T00:00:00.000Z",
                });
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: published,
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher} initialSnapshot={snapshot}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Published</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        await act(async () => {
            context?.setEditMode(true);
            await flush();
        });
        await settle();
        await act(async () => {
            context?.upsertPlaceholder(
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited",
                },
                "imperative"
            );
            await flush();
        });
        await act(async () => {
            await expect(context?.requestPublish()).rejects.toThrow(
                "The publish response is not valid."
            );

            await flush();
        });
        await settle();

        expect({
            heading: heading.textContent,
            saveStatus: context?.state.saveStatus,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
        }).toStrictEqual({
            heading: "Edited",
            saveStatus: "saved",
            hasUnpublishedDraft: true,
            publishable: true,
        });

        await act(async () => {
            await context?.exitEditMode();
            await flush();
        });
        await settle();
        await settle();

        const status = container.querySelector<HTMLElement>(
            "[data-raurus-launcher-status]"
        );

        expect({
            heading: heading.textContent,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            cueHidden: status?.hidden,
            cueText: status?.textContent,
        }).toStrictEqual({
            heading: "Published",
            hasUnpublishedDraft: true,
            cueHidden: false,
            cueText: "Draft saved — publish to go live",
        });
    });

    it("shows the saved draft cue from an owner snapshot before entering edit mode", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];

        const draft: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Edited",
            },
        ];

        const fetcher = async (input: RequestInfo | URL) => {
            await Promise.resolve();
            const url = requestUrl(input);
            requests.push(url);

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({ pageId: "/about", placeholders: draft });
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published",
                },
            ],
            canEdit: true,
            hasUnpublishedDraft: true,
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher} initialSnapshot={snapshot}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Published</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        const status = container.querySelector<HTMLElement>(
            "[data-raurus-launcher-status]"
        );

        const heading = container.querySelector<HTMLElement>("h1");

        expect({
            heading: heading?.textContent,
            requests,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            cueHidden: status?.hidden,
            cueText: status?.textContent,
        }).toStrictEqual({
            heading: "Published",
            requests: [],
            hasUnpublishedDraft: true,
            publishable: true,
            cueHidden: false,
            cueText: "Draft saved — publish to go live",
        });

        await act(async () => {
            container
                .querySelector<HTMLButtonElement>(
                    "[data-raurus-launcher] button"
                )
                ?.click();
            await flush();
        });
        await settle();
        await settle();

        expect({
            heading: heading?.textContent,
            draftRequested: requests.includes(
                "/_raurus/api/pages/%2Fabout/draft"
            ),
        }).toStrictEqual({ heading: "Edited", draftRequested: true });
    });

    it("checks Draft status for owner snapshots without the snapshot flag without applying Draft content", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];

        const fetcher = async (input: RequestInfo | URL) => {
            await Promise.resolve();
            const url = requestUrl(input);
            requests.push(url);

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Edited",
                        },
                    ],
                });
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published",
                },
            ],
            canEdit: true,
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher} initialSnapshot={snapshot}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Published</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await settle();

        const status = container.querySelector<HTMLElement>(
            "[data-raurus-launcher-status]"
        );

        expect({
            requests,
            heading: container.querySelector("h1")?.textContent,
            hero: context?.getById("hero"),
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            cueHidden: status?.hidden,
            cueText: status?.textContent,
        }).toStrictEqual({
            requests: ["/_raurus/api/pages/%2Fabout/draft"],
            heading: "Published",
            hero: {
                placeholder_id: "hero",
                type: "text",
                content: "Published",
            },
            hasUnpublishedDraft: true,
            publishable: true,
            cueHidden: false,
            cueText: "Draft saved — publish to go live",
        });
    });

    it("shows the saved draft cue on a fresh client-fetch owner load", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];

        const fetcher = async (input: RequestInfo | URL) => {
            await Promise.resolve();
            const url = requestUrl(input);
            requests.push(url);

            if (url === "/_raurus/api/pages/%2Fabout") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Published",
                        },
                    ],
                });
            }

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Edited",
                        },
                    ],
                });
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: true, canEdit: true });
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await settle();

        const status = container.querySelector<HTMLElement>(
            "[data-raurus-launcher-status]"
        );

        expect({
            heading: container.querySelector("h1")?.textContent,
            hero: context?.getById("hero"),
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            cueHidden: status?.hidden,
            cueText: status?.textContent,
            checkedDraft: requests.includes(
                "/_raurus/api/pages/%2Fabout/draft"
            ),
        }).toStrictEqual({
            heading: "Published",
            hero: {
                placeholder_id: "hero",
                type: "text",
                content: "Published",
            },
            hasUnpublishedDraft: true,
            publishable: true,
            cueHidden: false,
            cueText: "Draft saved — publish to go live",
            checkedDraft: true,
        });
    });

    it("does not check drafts or show a cue for viewers without edit capability", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];

        const fetcher = async (input: RequestInfo | URL) => {
            await Promise.resolve();
            const url = requestUrl(input);
            requests.push(url);

            if (url === "/_raurus/api/pages/%2Fabout") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Published",
                        },
                    ],
                });
            }

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Draft leak",
                        },
                    ],
                });
            }

            if (url === "/_raurus/session") {
                return jsonResponse({ authenticated: false, canEdit: false });
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await settle();

        expect({
            heading: container.querySelector("h1")?.textContent,
            canEdit: context?.state.canEdit,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            checkedDraft: requests.includes(
                "/_raurus/api/pages/%2Fabout/draft"
            ),
            launcherPresent:
                container.querySelector("[data-raurus-launcher]") !== null,
        }).toStrictEqual({
            heading: "Published",
            canEdit: false,
            hasUnpublishedDraft: false,
            publishable: false,
            checkedDraft: false,
            launcherPresent: false,
        });
    });

    it("keeps Publish disabled until draft saves succeed", async () => {
        window.history.replaceState(null, "", "/about");

        const published: Data[] = [
            {
                placeholder_id: "hero",
                type: "text",
                content: "Published",
            },
        ];

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === "/_raurus/api/pages/%2Fabout/draft") {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: published,
                });
            }

            if (
                url === "/_raurus/api/pages/%2Fabout/placeholders/hero" &&
                init?.method === "PUT"
            ) {
                const body = parseSavedPlaceholder(init.body);

                return jsonResponse(body);
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: published,
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher} initialSnapshot={snapshot}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Published</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await act(async () => {
            context?.setEditMode(true);
            await flush();
        });
        await settle();
        await settle();
        await act(async () => {
            container.querySelector<HTMLElement>("h1")?.click();
            await flush();
        });
        await act(async () => {
            context?.upsertPlaceholder(
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited",
                },
                "imperative"
            );
            await flush();
        });
        await settle();

        const publish = container.querySelector<HTMLButtonElement>(
            "[data-raurus-publish]"
        );

        expect({
            saveStatus: context?.state.saveStatus,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            publishDisabled: publish?.disabled,
        }).toStrictEqual({
            saveStatus: "saving",
            hasUnpublishedDraft: false,
            publishable: false,
            publishDisabled: true,
        });

        await act(async () => {
            await context?.requestSave("button");
            await flush();
        });
        await settle();

        const publishAfterSave = container.querySelector<HTMLButtonElement>(
            "[data-raurus-publish]"
        );

        expect({
            saveStatus: context?.state.saveStatus,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            publishDisabled: publishAfterSave?.disabled,
        }).toStrictEqual({
            saveStatus: "saved",
            hasUnpublishedDraft: true,
            publishable: true,
            publishDisabled: false,
        });
    });

    it("keeps Publish disabled after a failed draft save", async () => {
        window.history.replaceState(null, "", "/about");
        const pagePath = "/_raurus/api/pages/%2Fabout";

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === `${pagePath}/draft`) {
                return jsonResponse({
                    pageId: "/about",
                    placeholders: [
                        {
                            placeholder_id: "hero",
                            type: "text",
                            content: "Published",
                        },
                    ],
                });
            }

            if (
                url === `${pagePath}/placeholders/hero` &&
                init?.method === "PUT"
            ) {
                return Response.json(
                    { error: { message: "Save failed." } },
                    { status: 500 }
                );
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Published",
                },
            ],
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        const container = await mount(
            <RaurusPageProvider fetcher={fetcher} initialSnapshot={snapshot}>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Published</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await act(async () => {
            context?.setEditMode(true);
            await flush();
        });
        await settle();
        await settle();
        await act(async () => {
            container.querySelector<HTMLElement>("h1")?.click();
            await flush();
        });
        await act(async () => {
            context?.upsertPlaceholder(
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited",
                },
                "imperative"
            );
            await flush();
        });
        await act(async () => {
            await expect(context?.requestSave("button")).rejects.toThrow(
                "Save failed."
            );

            await flush();
        });
        await settle();

        const publish = container.querySelector<HTMLButtonElement>(
            "[data-raurus-publish]"
        );

        expect({
            saveStatus: context?.state.saveStatus,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            publishDisabled: publish?.disabled,
        }).toStrictEqual({
            saveStatus: "error",
            hasUnpublishedDraft: false,
            publishable: false,
            publishDisabled: true,
        });
    });

    it("restores the published view without a false draft cue when programmatic exit save fails", async () => {
        window.history.replaceState(null, "", "/about");
        const dirtyStates: boolean[] = [];
        const pagePath = "/_raurus/api/pages/%2Fabout";

        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ) => {
            await Promise.resolve();
            const url = requestUrl(input);

            if (url === `${pagePath}/draft`) {
                return jsonResponse({ pageId: "/about", placeholders: [] });
            }

            if (
                url === `${pagePath}/placeholders/hero` &&
                init?.method === "PUT"
            ) {
                return Response.json(
                    { error: { message: "Save failed." } },
                    { status: 500 }
                );
            }

            return new Response(null, { status: 404 });
        };

        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [],
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        const container = await mount(
            <RaurusPageProvider
                fetcher={fetcher}
                initialSnapshot={snapshot}
                onDirtyChange={(value) => {
                    dirtyStates.push(value);
                }}
            >
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusPageProvider>
        );

        await act(async () => {
            context?.setEditMode(true);
            await flush();
        });
        await settle();
        await settle();
        await act(async () => {
            context?.upsertPlaceholder(
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Edited",
                },
                "imperative"
            );
            await flush();
        });
        await act(async () => {
            context?.setEditMode(false);
            await flush();
        });
        await settle();
        await settle();
        await settle();

        const status = container.querySelector<HTMLElement>(
            "[data-raurus-launcher-status]"
        );

        expect({
            heading: container.querySelector("h1")?.textContent,
            hero: context?.getById("hero"),
            editMode: context?.getEditMode(),
            saveStatus: context?.state.saveStatus,
            hasUnpublishedDraft: context?.state.hasUnpublishedDraft,
            publishable: context?.state.publishable,
            cueHidden: status?.hidden,
            cueText: status?.textContent,
            dirty: dirtyStates.at(-1),
        }).toStrictEqual({
            heading: "Welcome",
            hero: {
                placeholder_id: "hero",
                type: "text",
                content: "Welcome",
            },
            editMode: false,
            saveStatus: "error",
            hasUnpublishedDraft: false,
            publishable: false,
            cueHidden: true,
            cueText: "",
            dirty: false,
        });
    });
});
