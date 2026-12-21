import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { RaurusEditable, RaurusPageProvider, useRaurus } from "../index";
import type { RaurusContextValue } from "../index";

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
