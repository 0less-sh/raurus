// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import type { RaurusContextValue, RaurusPageSnapshot } from "../index";
import { RaurusEditableText } from "./editable-text";
import { useRaurus } from "./provider";
import { RaurusPageProvider } from "./raurus-page-provider";

const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
};

const waitTick = async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    setTimeout(() => {
        resolve(undefined);
    }, 5);
    await promise;
};

const settle = async () => {
    await act(async () => {
        await waitTick();
        await flush();
    });
};

const waitForElement = async (container: HTMLElement, selector: string) => {
    const existing = container.querySelector(selector);

    if (existing !== null) {
        return existing;
    }

    const { promise, resolve } = Promise.withResolvers<Element>();

    const observer = new MutationObserver(() => {
        const element = container.querySelector(selector);

        if (element !== null) {
            observer.disconnect();
            resolve(element);
        }
    });

    observer.observe(container, { childList: true, subtree: true });

    return await promise;
};

const snapshot: () => RaurusPageSnapshot = (overrides = {}) => ({
    pageId: "/",
    placeholders: [
        {
            placeholder_id: "hero",
            type: "text",
            content: "Published hero",
        },
    ],
    canEdit: true,
    hasUnpublishedDraft: false,
    ...overrides,
});

const pendingFetcher = async () =>
    await Promise.withResolvers<Response>().promise;

const createErrorFetcher = () => {
    const response = Promise.withResolvers<Response>();

    return {
        fetcher: async () => await response.promise,
        fail: () => {
            response.resolve(new Response("Server error", { status: 500 }));
        },
    };
};

describe(RaurusPageProvider, () => {
    let root: Root | undefined;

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
                await flush();
            });
            root = undefined;
        }

        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
    });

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

    it("renders children from an initial snapshot without a loading flash", async () => {
        let context: RaurusContextValue | undefined;

        const Capture = () => {
            context = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusPageProvider
                fallback={<output>Loading page…</output>}
                initialSnapshot={snapshot()}
            >
                <Capture />
                <RaurusEditableText as="h1" id="hero">
                    Authored hero
                </RaurusEditableText>
            </RaurusPageProvider>
        );

        expect(container.querySelector("h1")?.textContent).toBe(
            "Published hero"
        );
        expect(container.querySelector("output")).toBeNull();
        expect(context?.state.canEdit).toBeTruthy();
        expect(context?.getInitialPlaceholder("hero")).toStrictEqual({
            placeholder_id: "hero",
            type: "text",
            content: "Published hero",
        });
    });

    it("shows fallback nodes while client content is loading", async () => {
        const container = await mount(
            <RaurusPageProvider
                fallback={<output>Loading page…</output>}
                fetcher={pendingFetcher}
            >
                <RaurusEditableText as="h1" id="hero">
                    Authored hero
                </RaurusEditableText>
            </RaurusPageProvider>
        );

        await settle();

        expect(container.textContent).toBe("Loading page…");
        expect(container.querySelector("h1")).toBeNull();
    });

    it("renders the default or custom error fallback when loading fails", async () => {
        const firstErrors = createErrorFetcher();

        const first = await mount(
            <RaurusPageProvider fetcher={firstErrors.fetcher}>
                <p>Should not render</p>
            </RaurusPageProvider>
        );

        firstErrors.fail();
        await waitForElement(first, '[role="alert"]');

        expect(first.querySelector('[role="alert"]')?.textContent).toBe(
            "Unable to load page (500)."
        );

        await act(async () => {
            root?.unmount();
            await flush();
        });
        root = undefined;

        const secondErrors = createErrorFetcher();

        const second = await mount(
            <RaurusPageProvider
                errorFallback={(message) => (
                    <aside data-error={message}>Failed: {message}</aside>
                )}
                fetcher={secondErrors.fetcher}
            >
                <p>Should not render</p>
            </RaurusPageProvider>
        );

        secondErrors.fail();
        await waitForElement(second, "aside");

        expect(second.querySelector("aside")?.textContent).toBe(
            "Failed: Unable to load page (500)."
        );
    });
});
