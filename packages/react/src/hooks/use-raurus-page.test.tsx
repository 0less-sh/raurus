import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { RaurusEditable, RaurusPageProvider, useRaurus } from "../index";
import type { RaurusContextValue, RaurusPageSnapshot } from "../index";

const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
};

const waitTick = async (): Promise<void> => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    setTimeout(() => {
        resolve(undefined);
    }, 0);
    await promise;
};

const settle = async (): Promise<void> => {
    await act(async () => {
        await waitTick();
        await flush();
    });
};

const jsonResponse = (body: unknown): Response =>
    Response.json(body, {
        headers: { "content-type": "application/json" },
    });

const emptyDraftFetcher = async (
    input: RequestInfo | URL
): Promise<Response> => {
    await Promise.resolve();
    let url: string;
    if (typeof input === "string") {
        url = input;
    } else if (input instanceof URL) {
        url = input.href;
    } else {
        const { url: inputUrl } = input;
        url = inputUrl;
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

const createFetcher = (state: { loggedOut: boolean }) => {
    const requests: string[] = [];
    const fetcher = async (input: RequestInfo | URL): Promise<Response> => {
        await Promise.resolve();
        let url: string;
        if (typeof input === "string") {
            url = input;
        } else if (input instanceof URL) {
            url = input.href;
        } else {
            ({ url } = input);
        }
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

    it("seeds from an SSR snapshot, loads drafts in edit mode, publishes, and reloads published on exit", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];
        const puts: unknown[] = [];
        let published = "Published";
        let draft = "Draft";
        const fetcher = async (
            input: RequestInfo | URL,
            init?: RequestInit
        ): Promise<Response> => {
            await Promise.resolve();
            let url: string;
            if (typeof input === "string") {
                url = input;
            } else if (input instanceof URL) {
                url = input.href;
            } else {
                const { url: inputUrl } = input;
                url = inputUrl;
            }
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
                const body: unknown = JSON.parse(
                    typeof init.body === "string" ? init.body : "{}"
                );
                puts.push(body);
                if (
                    typeof body === "object" &&
                    body !== null &&
                    "content" in body &&
                    typeof body.content === "string"
                ) {
                    draft = body.content;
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

    it("seeds from a snapshot when an explicit pageId matches on a non-root route", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];
        const fetcher = async (input: RequestInfo | URL): Promise<Response> => {
            await Promise.resolve();
            let url: string;
            if (typeof input === "string") {
                url = input;
            } else if (input instanceof URL) {
                url = input.href;
            } else {
                const { url: inputUrl } = input;
                url = inputUrl;
            }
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
                    <img src="https://cdn.example/cover.png" alt="Cover" />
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
});
