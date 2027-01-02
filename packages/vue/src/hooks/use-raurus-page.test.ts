// oxlint-disable vitest/max-expects -- integration tests assert related snapshot, request, and UI outcomes together.
// oxlint-disable vitest/prefer-to-be-truthy -- asserts explicit boolean capability and publish outcomes.
// oxlint-disable eslint/require-await -- fetchers are async boundaries even when returning prebuilt responses.
// oxlint-disable anti-slop/no-object-parameters -- test response helper accepts fixture payloads.
// oxlint-disable anti-slop/no-runtime-typeof -- test helper narrows RequestInfo inputs.
import { createLocaleQualifiedRaurusPagePaths } from "@raurus/core/page-paths";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { createApp, defineComponent, h, nextTick, reactive } from "vue";
import type { App } from "vue";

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
    UseRaurusPageResult,
} from "../index";

const flush = async () => {
    await nextTick();
    await Promise.resolve();
    await nextTick();
};

const waitForText = async (
    element: Element,
    predicate: (text: string) => boolean
) => {
    if (predicate(element.textContent?.trim() ?? "")) {
        return;
    }

    const { promise, resolve } = Promise.withResolvers<undefined>();

    const observer = new MutationObserver(() => {
        if (predicate(element.textContent?.trim() ?? "")) {
            observer.disconnect();
            resolve(undefined);
        }
    });

    observer.observe(element, {
        childList: true,
        subtree: true,
        characterData: true,
    });

    await promise;
};

const waitForSelector = async (container: HTMLElement, selector: string) => {
    const existing = container.querySelector(selector);

    if (existing !== null) {
        return existing;
    }

    const { promise, resolve } = Promise.withResolvers<Element>();

    const observer = new MutationObserver(() => {
        const next = container.querySelector(selector);

        if (next !== null) {
            observer.disconnect();
            resolve(next);
        }
    });

    observer.observe(container, {
        childList: true,
        subtree: true,
        attributes: true,
    });

    return await promise;
};

const jsonResponse = (body: string | number | boolean | null | object) =>
    Response.json(body, {
        headers: { "content-type": "application/json" },
    });

const readUrl = (input: RequestInfo | URL) => {
    if (typeof input === "string") {
        return input;
    }

    if (input instanceof URL) {
        return input.href;
    }

    return input.url;
};

const parseContent = (body: BodyInit | null | undefined) => {
    if (typeof body !== "string") {
        return "";
    }

    const parsed: unknown = JSON.parse(body);

    if (
        typeof parsed === "object" &&
        parsed !== null &&
        "content" in parsed &&
        typeof parsed.content === "string"
    ) {
        return parsed.content;
    }

    return "";
};

const placeholderContent = (data: Data | undefined) =>
    data?.type === "text" ? data.content : "";

const text = (id: string, content: string) =>
    ({
        placeholder_id: id,
        type: "text",
        content,
    }) satisfies Data;

describe(useRaurusPage, () => {
    const apps: App[] = [];

    const mount = async (render: () => ReturnType<typeof h>) => {
        const container = document.createElement("div");
        document.body.append(container);
        const app = createApp({ setup: () => render });
        app.mount(container);
        apps.push(app);
        await flush();

        return container;
    };

    afterEach(() => {
        for (const app of apps.splice(0)) {
            app.unmount();
        }

        document.body.innerHTML = "";
        window.history.replaceState(null, "", "/");
    });

    it("loads Published and Draft, saves, publishes, and reloads Published on edit exit", async () => {
        window.history.replaceState(null, "", "/about");

        let published = [text("hero", "Published")];
        let draft = [text("hero", "Draft")];
        const requests: string[] = [];
        let page: UseRaurusPageResult | undefined;

        const Probe = defineComponent({
            setup() {
                page = useRaurusPage({
                    fetcher: async (input, init) => {
                        await Promise.resolve();
                        const url = readUrl(input);
                        requests.push(`${init?.method ?? "GET"} ${url}`);

                        if (url === "/_raurus/session") {
                            return jsonResponse({
                                authenticated: true,
                                canEdit: true,
                            });
                        }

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
                            url ===
                                "/_raurus/api/pages/%2Fabout/placeholders/hero" &&
                            init?.method === "PUT"
                        ) {
                            const content = parseContent(init.body);
                            draft = [text("hero", content)];

                            return jsonResponse(text("hero", content));
                        }

                        if (
                            url === "/_raurus/api/pages/%2Fabout/publish" &&
                            init?.method === "POST"
                        ) {
                            published = structuredClone(draft);

                            return jsonResponse({
                                pageId: "/about",
                                placeholders: published,
                                revision: 2,
                                publishedAt: "2026-12-31T00:00:00.000Z",
                                published: true,
                            });
                        }

                        return new Response(null, { status: 404 });
                    },
                });

                return () =>
                    h(
                        "output",
                        [
                            `loading:${String(page?.state.value.loading)}`,
                            `canEdit:${String(page?.state.value.canEdit)}`,
                            `hero:${placeholderContent(page?.state.value.initialPlaceholders?.get("hero"))}`,
                            `status:${String(page?.state.value.saveStatus)}`,
                        ].join("|")
                    );
            },
        });

        const container = await mount(() => h(Probe));
        const output = container.querySelector("output");

        if (!output) {
            throw new Error("Missing page probe output");
        }

        await waitForText(
            output,
            (value) =>
                value.includes("loading:false") &&
                value.includes("canEdit:true") &&
                value.includes("hero:Published")
        );

        expect({
            pageId: page?.pageId.value,
            loading: page?.state.value.loading,
            canEdit: page?.state.value.canEdit,
            hero: page?.state.value.initialPlaceholders?.get("hero"),
        }).toStrictEqual({
            pageId: "/about",
            loading: false,
            canEdit: true,
            hero: published[0],
        });

        page?.handleEditModeChange(true);

        await waitForText(output, (value) => value.includes("hero:Draft"));

        expect(
            page?.state.value.initialPlaceholders?.get("hero")
        ).toStrictEqual(draft[0]);

        page?.handlePlaceholderChange(text("hero", "Edited"), {
            reason: "imperative",
            canceled: false,
            cancel: () => {},
            source: "virtual",
        });
        await flush();
        await page?.flushSave();

        await waitForText(output, (value) => value.includes("status:saved"));

        expect(page?.state.value.saveStatus).toBe("saved");

        await expect(page?.handlePublish()).resolves.toBe(true);

        await waitForText(output, (value) =>
            value.includes("status:published")
        );

        expect({
            saveStatus: page?.state.value.saveStatus,
            hasUnpublishedDraft: page?.state.value.hasUnpublishedDraft,
        }).toStrictEqual({
            saveStatus: "published",
            hasUnpublishedDraft: false,
        });

        const initialPublishedRequests = requests.filter(
            (entry) => entry === "GET /_raurus/api/pages/%2Fabout"
        ).length;

        page?.handleEditModeChange(false);

        await waitForText(output, (value) => value.includes("hero:Edited"));

        expect({
            initialPublishedRequests,
            totalPublishedRequests: requests.filter(
                (entry) => entry === "GET /_raurus/api/pages/%2Fabout"
            ).length,
        }).toStrictEqual({
            initialPublishedRequests: 1,
            totalPublishedRequests: 2,
        });
    });

    it("seeds from a matching snapshot without loading and discards a mismatched one", async () => {
        window.history.replaceState(null, "", "/about");
        const requests: string[] = [];

        const fetcher = async (input: RequestInfo | URL) => {
            await Promise.resolve();
            requests.push(readUrl(input));

            return jsonResponse({ placeholders: [], canEdit: false });
        };

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [text("hero", "Snapshot")],
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        let matched: UseRaurusPageResult | undefined;

        const Matched = defineComponent({
            setup() {
                matched = useRaurusPage({
                    fetcher,
                    pageId: "/about",
                    initialSnapshot: snapshot,
                });

                return () =>
                    h(
                        "output",
                        `loading:${String(matched?.state.value.loading)}|hero:${placeholderContent(matched?.state.value.initialPlaceholders?.get("hero"))}`
                    );
            },
        });

        const container = await mount(() => h(Matched));
        const matchedOutput = container.querySelector("output");

        if (!matchedOutput) {
            throw new Error("Missing matched output");
        }

        await waitForText(matchedOutput, (value) =>
            value.includes("loading:false")
        );

        expect({
            loading: matched?.state.value.loading,
            hero: matched?.state.value.initialPlaceholders?.get("hero"),
            requests,
        }).toStrictEqual({
            loading: false,
            hero: snapshot.placeholders[0],
            requests: [],
        });

        let mismatched: UseRaurusPageResult | undefined;

        const Mismatched = defineComponent({
            setup() {
                mismatched = useRaurusPage({
                    fetcher,
                    pageId: "/about",
                    initialSnapshot: { ...snapshot, pageId: "/home" },
                });

                return () =>
                    h(
                        "output",
                        `loading:${String(mismatched?.state.value.loading)}|requested:${String(requests.includes("/_raurus/api/pages/%2Fabout"))}`
                    );
            },
        });

        const second = document.createElement("div");
        document.body.append(second);
        const app = createApp({ setup: () => () => h(Mismatched) });
        app.mount(second);
        apps.push(app);
        const secondOutput = second.querySelector("output");

        if (!secondOutput) {
            throw new Error("Missing mismatched output");
        }

        await waitForText(
            secondOutput,
            (value) =>
                value.includes("requested:true") &&
                value.includes("loading:false")
        );

        expect({
            loading: mismatched?.state.value.loading,
            requested: requests.includes("/_raurus/api/pages/%2Fabout"),
        }).toStrictEqual({
            loading: false,
            requested: true,
        });
    });

    it("resolves localized Page ids through pagePaths and reactive locales", async () => {
        const pagePaths = createLocaleQualifiedRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
            defaultLocale: "en",
            localePrefix: "as-needed",
            rewrites: { "/ueber-uns": "/about" },
        });

        const requests: string[] = [];

        const options = reactive({
            pagePaths,
            locale: "de",
            fetcher: async (input: RequestInfo | URL) => {
                await Promise.resolve();
                requests.push(readUrl(input));

                return jsonResponse({
                    pageId: "/de/about",
                    placeholders: [],
                });
            },
        });

        let page: UseRaurusPageResult | undefined;

        const Probe = defineComponent({
            setup() {
                page = useRaurusPage(options);

                return () => h("output", page?.pageId.value ?? "");
            },
        });

        window.history.replaceState(null, "", "/docs/de/ueber-uns");
        const container = await mount(() => h(Probe));
        const output = container.querySelector("output");

        if (!output) {
            throw new Error("Missing localized output");
        }

        await waitForText(output, (value) => value === "/de/about");

        expect({
            pageId: page?.pageId.value,
            requested: requests.includes("/_raurus/api/pages/%2Fde%2Fabout"),
        }).toStrictEqual({
            pageId: "/de/about",
            requested: true,
        });

        options.locale = "en";
        window.history.replaceState(null, "", "/docs/ueber-uns");
        window.dispatchEvent(new PopStateEvent("popstate"));
        await waitForText(output, (value) => value === "/en/about");

        expect(page?.pageId.value).toBe("/en/about");
    });

    it("exits Edit mode when focus reveals the owner logged out in another tab", async () => {
        window.history.replaceState(null, "", "/about");
        let loggedOut = false;
        const requests: string[] = [];
        let page: UseRaurusPageResult | undefined;

        const Probe = defineComponent({
            setup() {
                page = useRaurusPage({
                    fetcher: async (input) => {
                        await Promise.resolve();
                        const url = readUrl(input);
                        requests.push(url);

                        if (url === "/_raurus/session") {
                            return jsonResponse({
                                authenticated: !loggedOut,
                                canEdit: !loggedOut,
                            });
                        }

                        if (url === "/_raurus/api/pages/%2Fabout/draft") {
                            return jsonResponse({
                                pageId: "/about",
                                placeholders: [],
                            });
                        }

                        return jsonResponse({
                            pageId: "/about",
                            placeholders: [],
                        });
                    },
                });

                return () => h("output", String(page?.state.value.canEdit));
            },
        });

        const container = await mount(() => h(Probe));
        const output = container.querySelector("output");

        if (!output) {
            throw new Error("Missing focus probe output");
        }

        await waitForText(output, (value) => value === "true");
        page?.handleEditModeChange(true);
        await flush();

        expect(page?.state.value.canEdit).toBe(true);

        loggedOut = true;
        window.dispatchEvent(new Event("focus"));

        await waitForText(output, (value) => value === "false");

        expect({
            canEdit: page?.state.value.canEdit,
            sessionChecks: requests.filter((url) => url === "/_raurus/session")
                .length,
        }).toStrictEqual({
            canEdit: false,
            sessionChecks: 2,
        });
    });

    it("exposes loading, fallback, error, and edit wiring through RaurusPageProvider", async () => {
        window.history.replaceState(null, "", "/about");

        const snapshot: RaurusPageSnapshot = {
            pageId: "/about",
            placeholders: [text("hero", "Published hero")],
            canEdit: true,
            hasUnpublishedDraft: false,
        };

        const requests: string[] = [];
        let context: RaurusContextValue | undefined;

        const Capture = defineComponent({
            setup() {
                context = useRaurus();

                return () => h("output", `status:${context?.state.saveStatus}`);
            },
        });

        const container = await mount(() =>
            h(
                RaurusPageProvider,
                {
                    fetcher: async (input, init) => {
                        const url = readUrl(input);
                        requests.push(`${init?.method ?? "GET"} ${url}`);

                        if (url === "/_raurus/api/pages/%2Fabout/draft") {
                            return jsonResponse({
                                pageId: "/about",
                                placeholders: [text("hero", "Draft hero")],
                            });
                        }

                        if (
                            url ===
                            "/_raurus/api/pages/%2Fabout/placeholders/hero"
                        ) {
                            return jsonResponse(
                                text("hero", parseContent(init?.body))
                            );
                        }

                        return new Response(null, { status: 404 });
                    },
                    initialSnapshot: snapshot,
                },
                () => [
                    h(Capture),
                    h(RaurusEditable, { id: "hero" }, () =>
                        h("h1", "Authored")
                    ),
                ]
            )
        );

        expect({
            heading: container.querySelector("h1")?.textContent,
            requests,
        }).toStrictEqual({
            heading: "Published hero",
            requests: [],
        });

        context?.setEditMode(true);

        const draftHeading = await waitForSelector(container, "h1");

        await waitForText(draftHeading, (value) => value === "Draft hero");

        expect(container.querySelector("h1")?.textContent).toBe("Draft hero");

        context?.upsertPlaceholder(
            "hero",
            text("hero", "Edited"),
            "imperative"
        );
        await flush();
        await context?.requestSave("button");

        const status = container.querySelector("output");

        if (!status) {
            throw new Error("Missing provider status");
        }

        await waitForText(status, (value) => value === "status:saved");

        expect(context?.state.saveStatus).toBe("saved");
    });

    it("renders loading, custom error, and client-load fallbacks", async () => {
        window.history.replaceState(null, "", "/about");
        const pending = Promise.withResolvers<Response>();

        const loadingContainer = await mount(() =>
            h(
                RaurusPageProvider,
                {
                    fetcher: async () => await pending.promise,
                    fallback: h("output", "Loading page…"),
                },
                () => h("p", "Should not render")
            )
        );

        expect(loadingContainer.textContent).toBe("Loading page…");

        pending.resolve(new Response("Server error", { status: 500 }));

        const alert = await waitForSelector(loadingContainer, "[role='alert']");

        expect(alert.textContent).toBe("Unable to load page (500).");

        const errorContainer = await mount(() =>
            h(
                RaurusPageProvider,
                {
                    fetcher: async () => new Response("down", { status: 503 }),
                    errorFallback: (message) =>
                        h("aside", `Failed: ${message}`),
                },
                () => h("p", "Should not render")
            )
        );

        const aside = await waitForSelector(errorContainer, "aside");

        expect(aside.textContent).toBe("Failed: Unable to load page (503).");

        const loaded = await mount(() =>
            h(
                RaurusPageProvider,
                {
                    fetcher: async () =>
                        jsonResponse({
                            pageId: "/about",
                            placeholders: [text("hero", "Loaded hero")],
                        }),
                },
                () =>
                    h(RaurusEditable, { id: "hero" }, () => h("h1", "Authored"))
            )
        );

        const heading = await waitForSelector(loaded, "h1");

        await waitForText(heading, (value) => value === "Loaded hero");

        expect(heading.textContent).toBe("Loaded hero");
    });
});
