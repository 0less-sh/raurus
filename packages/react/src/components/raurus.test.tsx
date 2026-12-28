import { act, createElement } from "react";
import type { ReactNode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { renderToString } from "react-dom/server.browser";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vite-plus/test";

import {
    RaurusEditable,
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
    RaurusProvider,
    useRaurus,
} from "../index";
import type { Data, RaurusContextValue } from "../index";

const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
};

const formatWarnArgs = (args: readonly unknown[]) => args.map(String).join(" ");

describe("raurus react", () => {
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

    it("selects and edits an editable child in edit mode", async () => {
        const container = await mount(
            <RaurusProvider enableEdit>
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        expect(heading.dataset["raurusId"]).toBe("hero");
        expect(Object.hasOwn(heading.dataset, "raurusSelected")).toBeFalsy();

        await act(async () => {
            heading.click();
            await flush();
        });

        expect(Object.hasOwn(heading.dataset, "raurusSelected")).toBeTruthy();

        await act(async () => {
            heading.click();
            await flush();
        });

        expect(heading.getAttribute("contenteditable")).toBe("true");
    });

    it("renders categorized editable components with string and inline children", async () => {
        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusProvider enableEdit>
                <Capture />
                <RaurusEditableText as="h1" className="hero-title" id="title">
                    <span>Welcome</span> <b>back</b>
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="hero-subtitle"
                    id="subtitle"
                >
                    Subtitle
                </RaurusEditableText>
                <RaurusEditableImage
                    alt="Cover"
                    className="hero-image"
                    id="image"
                    src="https://cdn.example/authored.png"
                />
                <RaurusEditableLink
                    className="hero-link"
                    href="https://example.com"
                    id="link"
                >
                    Learn more
                </RaurusEditableLink>
            </RaurusProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");
        const paragraph = container.querySelector<HTMLElement>("p");
        const image = container.querySelector<HTMLImageElement>("img");
        const link = container.querySelector<HTMLAnchorElement>("a");

        if (!heading || !paragraph || !image || !link) {
            throw new Error("Missing categorized editable elements");
        }

        expect({
            heading: {
                className: heading.className,
                id: heading.dataset["raurusId"],
                innerHTML: heading.innerHTML,
                tagName: heading.tagName,
            },
            paragraph: {
                className: paragraph.className,
                id: paragraph.dataset["raurusId"],
                text: paragraph.textContent,
            },
            image: {
                alt: image.alt,
                className: image.className,
                id: image.dataset["raurusId"],
                src: image.getAttribute("src"),
            },
            link: {
                className: link.className,
                href: link.getAttribute("href"),
                id: link.dataset["raurusId"],
                text: link.textContent,
            },
            placeholders: [
                api?.getById("title"),
                api?.getById("subtitle"),
                api?.getById("image"),
                api?.getById("link"),
            ],
        }).toStrictEqual({
            heading: {
                className: "hero-title",
                id: "title",
                innerHTML: "<span>Welcome</span> <b>back</b>",
                tagName: "H1",
            },
            paragraph: {
                className: "hero-subtitle",
                id: "subtitle",
                text: "Subtitle",
            },
            image: {
                alt: "Cover",
                className: "hero-image",
                id: "image",
                src: "https://cdn.example/authored.png",
            },
            link: {
                className: "hero-link",
                href: "https://example.com",
                id: "link",
                text: "Learn more",
            },
            placeholders: [
                {
                    placeholder_id: "title",
                    type: "text",
                    content: "<span>Welcome</span> <b>back</b>",
                },
                {
                    placeholder_id: "subtitle",
                    type: "text",
                    content: "Subtitle",
                },
                {
                    placeholder_id: "image",
                    type: "image",
                    url: "https://cdn.example/authored.png",
                    alt: "Cover",
                },
                {
                    placeholder_id: "link",
                    type: "link",
                    link: "https://example.com",
                    text: "Learn more",
                },
            ],
        });

        await act(async () => {
            heading.click();
            heading.click();
            await flush();
        });

        expect(heading.getAttribute("contenteditable")).toBe("true");
    });

    it("renders stored categorized placeholders in server HTML with component styling", async () => {
        const placeholders = new Map<string, Data>([
            [
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "<em>Stored heading</em>",
                },
            ],
            [
                "cover",
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: "https://cdn.example/stored.png",
                    alt: "Stored cover",
                },
            ],
            [
                "link",
                {
                    placeholder_id: "link",
                    type: "link",
                    link: "https://raurus.dev",
                    text: "Stored link",
                },
            ],
        ]);

        const tree = (
            <RaurusProvider initialPlaceholders={placeholders}>
                <RaurusEditableText as="h1" className="hero-title" id="hero">
                    Authored heading
                </RaurusEditableText>
                <RaurusEditableImage
                    alt="Cover"
                    className="hero-image"
                    id="cover"
                    src="https://cdn.example/authored.png"
                />
                <RaurusEditableLink
                    className="hero-link"
                    href="https://example.com"
                    id="link"
                >
                    Authored link
                </RaurusEditableLink>
            </RaurusProvider>
        );

        const markup = renderToString(tree);

        expect({
            hasClassName: markup.includes('class="hero-title"'),
            hasStoredHeading: markup.includes("<em>Stored heading</em>"),
            hasAuthoredHeading: markup.includes("Authored heading"),
            hasStoredImage: markup.includes("https://cdn.example/stored.png"),
            hasStoredImageAlt: markup.includes('alt="Stored cover"'),
            hasAuthoredImage: markup.includes(
                "https://cdn.example/authored.png"
            ),
            hasAuthoredImageAlt: markup.includes('alt="Cover"'),
            hasStoredLink: markup.includes("Stored link"),
            hasStoredHref: markup.includes("https://raurus.dev"),
            hasLinkClassName: markup.includes('class="hero-link"'),
        }).toStrictEqual({
            hasClassName: true,
            hasStoredHeading: true,
            hasAuthoredHeading: false,
            hasStoredImage: true,
            hasStoredImageAlt: true,
            hasAuthoredImage: false,
            hasAuthoredImageAlt: false,
            hasStoredLink: true,
            hasStoredHref: true,
            hasLinkClassName: true,
        });

        const container = document.createElement("div");
        container.innerHTML = markup;
        document.body.append(container);
        root = hydrateRoot(container, tree);
        await act(async () => {
            await flush();
        });

        expect({
            heading: container.querySelector("h1")?.innerHTML,
            headingClass: container.querySelector("h1")?.className,
            image: container.querySelector("img")?.getAttribute("src"),
            imageClass: container.querySelector("img")?.className,
            link: container.querySelector("a")?.textContent,
            linkClass: container.querySelector("a")?.className,
            href: container.querySelector("a")?.getAttribute("href"),
        }).toStrictEqual({
            heading: "<em>Stored heading</em>",
            headingClass: "hero-title",
            image: "https://cdn.example/stored.png",
            imageClass: "hero-image",
            link: "Stored link",
            linkClass: "hero-link",
            href: "https://raurus.dev",
        });
    });

    it("exposes provider state and api through useRaurus", async () => {
        let api: RaurusContextValue | undefined;

        const Status = () => {
            const context = useRaurus();
            api = context;

            return (
                <output data-testid="mode">
                    {context.editMode ? "ON" : "OFF"}
                </output>
            );
        };

        const container = await mount(
            <RaurusProvider>
                <Status />
            </RaurusProvider>
        );

        const status = container.querySelector("[data-testid='mode']");

        expect(status?.textContent).toBe("OFF");
        expect(api?.getEditMode()).toBeFalsy();

        await act(async () => {
            api?.setEditMode(true);
            await flush();
        });

        expect(status?.textContent).toBe("ON");
        expect(api?.getEditMode()).toBeTruthy();

        api?.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Welcome",
        });
        const placeholder = api?.getById("hero");

        if (!placeholder || placeholder.type !== "text") {
            throw new Error("Missing text placeholder");
        }

        expect(placeholder.content).toBe("Welcome");
    });

    it("registers initial placeholder content from editable children", async () => {
        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        await mount(
            <RaurusProvider enableEdit>
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusProvider>
        );

        expect(api?.getById("hero")).toMatchObject({
            placeholder_id: "hero",
            type: "text",
            content: "Welcome",
        });
    });

    it("renders the mirrored drawer for the selected editable", async () => {
        const container = await mount(
            <RaurusProvider enableEdit>
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        await act(async () => {
            heading.click();
            await flush();
        });

        const drawer = container.querySelector<HTMLElement>(
            "[data-raurus-drawer]"
        );

        const editor = drawer?.querySelector<HTMLElement>(
            "[data-raurus-rich-text]"
        );

        if (!editor) {
            throw new Error("Missing drawer rich text editor");
        }

        expect(editor.innerHTML).toBe("Welcome");

        await act(async () => {
            editor.innerHTML = "<strong>Drawer edit</strong>";
            editor.dispatchEvent(new Event("input", { bubbles: true }));
            await flush();
        });

        expect(heading.innerHTML).toBe("<strong>Drawer edit</strong>");
    });

    it("forwards Admin surface capability and Drawer copy options", async () => {
        const container = await mount(
            <RaurusProvider
                drawerHint="Local browser draft"
                enableEdit
                hasAdminSurface={false}
            >
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        await act(async () => {
            heading.click();
            await flush();
        });

        const drawer = container.querySelector<HTMLElement>(
            "[data-raurus-drawer]"
        );

        const dashboard = drawer?.querySelector<HTMLElement>(
            "[data-raurus-drawer-dashboard]"
        );

        const logout = drawer?.querySelector<HTMLElement>(
            "[data-raurus-drawer-logout-form]"
        );

        const hint = drawer?.querySelector<HTMLElement>(
            "[data-raurus-drawer-hint]"
        );

        expect({
            dashboardHidden: dashboard?.hidden,
            logoutHidden: logout?.hidden,
            hint: hint?.textContent,
        }).toStrictEqual({
            dashboardHidden: true,
            logoutHidden: true,
            hint: "Local browser draft",
        });
    });

    it("mirrors editable edits into the drawer", async () => {
        const container = await mount(
            <RaurusProvider enableEdit>
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
                <RaurusEditable id="link">
                    <a href="https://example.com">Example</a>
                </RaurusEditable>
            </RaurusProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");
        const link = container.querySelector<HTMLElement>("a");

        if (!heading || !link) {
            throw new Error("Missing editable elements");
        }

        await act(async () => {
            heading.click();
            heading.click();
            await flush();
        });

        const editor = container.querySelector<HTMLElement>(
            "[data-raurus-rich-text]"
        );

        if (!editor) {
            throw new Error("Missing drawer rich text editor");
        }

        await act(async () => {
            heading.innerHTML = "<em>Page edit</em>";
            heading.dispatchEvent(new Event("input", { bubbles: true }));
            await flush();
        });

        expect(editor.innerHTML).toBe("<em>Page edit</em>");

        await act(async () => {
            link.click();
            await flush();
        });

        const inputs = [
            ...container.querySelectorAll<HTMLInputElement>(
                '[data-raurus-form="link"] input[type="text"]'
            ),
        ];

        if (inputs.length !== 2) {
            throw new Error("Missing link inputs");
        }

        await act(async () => {
            link.textContent = "Read the docs";
            link.dispatchEvent(new Event("input", { bubbles: true }));
            await flush();
        });

        expect(inputs.map((input) => input.value)).toStrictEqual([
            "Read the docs",
            "https://example.com",
        ]);
    });

    it("renders stored placeholders in server HTML and hydrates without overwriting", async () => {
        const placeholders = new Map<string, Data>([
            [
                "hero",
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "<em>Stored heading</em>",
                },
            ],
            [
                "cover",
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: "https://cdn.example/stored.png",
                    alt: "Stored cover",
                },
            ],
            [
                "link",
                {
                    placeholder_id: "link",
                    type: "link",
                    link: "https://raurus.dev",
                    text: "Stored link",
                },
            ],
        ]);

        const tree = (
            <RaurusProvider initialPlaceholders={placeholders}>
                <RaurusEditable id="hero">
                    <h1>Authored heading</h1>
                </RaurusEditable>
                <RaurusEditable id="cover">
                    {createElement("img", {
                        alt: "Cover",
                        src: "https://cdn.example/authored.png",
                    })}
                </RaurusEditable>
                <RaurusEditable id="link">
                    <a href="https://example.com">Authored link</a>
                </RaurusEditable>
            </RaurusProvider>
        );

        const markup = renderToString(tree);

        expect({
            hasStoredHeading: markup.includes("<em>Stored heading</em>"),
            hasAuthoredHeading: markup.includes("Authored heading"),
            hasStoredImage: markup.includes("https://cdn.example/stored.png"),
            hasStoredImageAlt: markup.includes('alt="Stored cover"'),
            hasAuthoredImage: markup.includes(
                "https://cdn.example/authored.png"
            ),
            hasAuthoredImageAlt: markup.includes('alt="Cover"'),
            hasStoredLink: markup.includes("Stored link"),
            hasStoredHref: markup.includes("https://raurus.dev"),
        }).toStrictEqual({
            hasStoredHeading: true,
            hasAuthoredHeading: false,
            hasStoredImage: true,
            hasStoredImageAlt: true,
            hasAuthoredImage: false,
            hasAuthoredImageAlt: false,
            hasStoredLink: true,
            hasStoredHref: true,
        });

        const container = document.createElement("div");
        container.innerHTML = markup;
        document.body.append(container);
        root = hydrateRoot(container, tree);
        await act(async () => {
            await flush();
        });

        expect({
            heading: container.querySelector("h1")?.innerHTML,
            image: container.querySelector("img")?.getAttribute("src"),
            imageAlt: container.querySelector("img")?.getAttribute("alt"),
            link: container.querySelector("a")?.textContent,
            href: container.querySelector("a")?.getAttribute("href"),
        }).toStrictEqual({
            heading: "<em>Stored heading</em>",
            image: "https://cdn.example/stored.png",
            imageAlt: "Stored cover",
            link: "Stored link",
            href: "https://raurus.dev",
        });
    });

    it("forwards placeholder change and image resolver options", async () => {
        const changes: { reason: string; type: string }[] = [];
        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        await mount(
            <RaurusProvider
                enableEdit
                onPlaceholderChange={(data, details) => {
                    changes.push({ reason: details.reason, type: data.type });
                }}
                resolveImage={(file) => `https://cdn.example/${file.name}`}
            >
                <Capture />
                <RaurusEditable id="hero">
                    <h1>Welcome</h1>
                </RaurusEditable>
            </RaurusProvider>
        );

        expect(changes.at(-1)).toStrictEqual({
            reason: "capture",
            type: "text",
        });

        if (!api) {
            throw new Error("Missing Raurus context");
        }

        const file = new File(["image"], "cover.png", { type: "image/png" });

        await expect(api.resolveImage(file)).resolves.toBe(
            "https://cdn.example/cover.png"
        );
    });

    it("warns in development for missing and duplicate placeholder ids", async () => {
        const warnSpy = vi.spyOn(console, "warn");
        let warnings: string[] = [];

        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        let container: HTMLElement | undefined;

        try {
            container = await mount(
                <RaurusProvider enableEdit>
                    <Capture />
                    <RaurusEditable>
                        <h1>No stable id</h1>
                    </RaurusEditable>
                    <RaurusEditable id="duplicate">
                        <p>First</p>
                    </RaurusEditable>
                    <RaurusEditable id="duplicate">
                        <p>Second</p>
                    </RaurusEditable>
                </RaurusProvider>
            );
            warnings = warnSpy.mock.calls.map((args) => formatWarnArgs(args));
        } finally {
            warnSpy.mockRestore();
        }

        const heading = container?.querySelector<HTMLElement>("h1");

        const duplicates = [
            ...(container?.querySelectorAll<HTMLElement>("p[data-raurus-id]") ??
                []),
        ];

        if (!heading || duplicates.length !== 2) {
            throw new Error("Missing editable elements");
        }

        expect({
            missingWarning: warnings.some((warning) =>
                warning.includes("missing a stable id")
            ),
            duplicateWarning: warnings.some((warning) =>
                warning.includes('Duplicate placeholder id "duplicate"')
            ),
            generatedIdMatches:
                heading.dataset["raurusId"] === heading.id &&
                heading.id.length > 0,
            generatedPlaceholder: api?.getById(heading.id),
            duplicateIds: duplicates.map(
                (element) => element.dataset["raurusId"]
            ),
            duplicatePlaceholder: api?.getById("duplicate"),
            duplicateTexts: duplicates.map((element) => element.textContent),
        }).toStrictEqual({
            missingWarning: true,
            duplicateWarning: true,
            generatedIdMatches: true,
            generatedPlaceholder: {
                placeholder_id: api?.getById(heading.id)?.placeholder_id,
                type: "text",
                content: "No stable id",
            },
            duplicateIds: ["duplicate", "duplicate"],
            duplicatePlaceholder: {
                placeholder_id: "duplicate",
                type: "text",
                content: "First",
            },
            duplicateTexts: ["First", "First"],
        });
    });

    it("suppresses development-only id and duplicate warnings in production", async () => {
        const warnSpy = vi.spyOn(console, "warn");

        // SAFETY: globalThis is always present; process is optional in browser bundles.
        const runtime = globalThis as {
            process?: { env?: { NODE_ENV?: string } };
        };

        const originalProcess = runtime.process;
        let warnings: string[] = [];

        runtime.process = {
            env: { NODE_ENV: "production" },
        };

        try {
            await mount(
                <RaurusProvider enableEdit>
                    <RaurusEditable>
                        <h1>No stable id</h1>
                    </RaurusEditable>
                    <RaurusEditable id="duplicate">
                        <p>First</p>
                    </RaurusEditable>
                    <RaurusEditable id="duplicate">
                        <p>Second</p>
                    </RaurusEditable>
                </RaurusProvider>
            );
            warnings = warnSpy.mock.calls.map((args) => formatWarnArgs(args));
        } finally {
            if (originalProcess === undefined) {
                delete runtime.process;
            } else {
                runtime.process = originalProcess;
            }

            warnSpy.mockRestore();
        }

        expect(
            warnings.filter((warning) => warning.includes("[Raurus]"))
        ).toStrictEqual([]);
    });

    it("normalizes empty placeholder ids across React and core-ui identity", async () => {
        const warnSpy = vi.spyOn(console, "warn");

        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        let container: HTMLElement | undefined;

        try {
            container = await mount(
                <RaurusProvider enableEdit>
                    <Capture />
                    <RaurusEditable placeholderId="">
                        <h1>Generated fallback</h1>
                    </RaurusEditable>
                    <RaurusEditable id="from-id" placeholderId="">
                        <p>Fallback to id</p>
                    </RaurusEditable>
                </RaurusProvider>
            );
        } finally {
            warnSpy.mockRestore();
        }

        const heading = container?.querySelector<HTMLElement>("h1");
        const paragraph = container?.querySelector<HTMLElement>("p");

        if (!heading || !paragraph) {
            throw new Error("Missing editable elements");
        }

        expect({
            generatedIdMatches:
                heading.dataset["raurusId"] === heading.id &&
                heading.id.length > 0,
            generatedPlaceholder: api?.getById(heading.id),
            fallbackId: paragraph.dataset["raurusId"],
            fallbackDomId: paragraph.id,
            fallbackPlaceholder: api?.getById("from-id"),
            emptyPlaceholder: api?.getById(""),
        }).toStrictEqual({
            generatedIdMatches: true,
            generatedPlaceholder: {
                placeholder_id: api?.getById(heading.id)?.placeholder_id,
                type: "text",
                content: "Generated fallback",
            },
            fallbackId: "from-id",
            fallbackDomId: "from-id",
            fallbackPlaceholder: {
                placeholder_id: "from-id",
                type: "text",
                content: "Fallback to id",
            },
            emptyPlaceholder: undefined,
        });
    });

    it("gives placeholderId precedence over id", async () => {
        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        const container = await mount(
            <RaurusProvider enableEdit>
                <Capture />
                <RaurusEditable id="from-id" placeholderId="from-placeholder">
                    <h1>Precedence</h1>
                </RaurusEditable>
            </RaurusProvider>
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable element");
        }

        expect({
            dataId: heading.dataset["raurusId"],
            domId: heading.id,
            placeholder: api?.getById("from-placeholder"),
            idPlaceholder: api?.getById("from-id"),
            placeholderIds: api?.getPlaceholderIds(),
        }).toStrictEqual({
            dataId: "from-placeholder",
            domId: "from-placeholder",
            placeholder: {
                placeholder_id: "from-placeholder",
                type: "text",
                content: "Precedence",
            },
            idPlaceholder: undefined,
            placeholderIds: ["from-placeholder"],
        });
    });

    it("resets initial data and recaptures when the placeholder id changes in place", async () => {
        const initialPlaceholders = new Map<string, Data>([
            [
                "first",
                {
                    placeholder_id: "first",
                    type: "text",
                    content: "Stored first",
                },
            ],
        ]);

        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        const tree = (id: string, authored: string) => (
            <RaurusProvider initialPlaceholders={initialPlaceholders}>
                <Capture />
                <RaurusEditable id={id}>
                    <h1>{authored}</h1>
                </RaurusEditable>
            </RaurusProvider>
        );

        const container = await mount(tree("first", "First authored"));

        expect(container.querySelector("h1")?.textContent).toBe("Stored first");

        await act(async () => {
            root?.render(tree("second", "Second authored"));
            await flush();
        });

        expect({
            content: container.querySelector("h1")?.textContent,
            first: api?.getById("first"),
            second: api?.getById("second"),
        }).toStrictEqual({
            content: "Second authored",
            first: {
                placeholder_id: "first",
                type: "text",
                content: "Stored first",
            },
            second: {
                placeholder_id: "second",
                type: "text",
                content: "Second authored",
            },
        });
    });

    it("remounts the editable element when the placeholder id changes in place", async () => {
        let api: RaurusContextValue | undefined;

        const Capture = () => {
            api = useRaurus();

            return null;
        };

        // oxlint-disable-next-line unicorn/consistent-function-scoping -- JSX capture component from the test scope
        const tree = (id: string) => (
            <RaurusProvider enableEdit>
                <Capture />
                <RaurusEditable id={id}>
                    <h1>Shared authored</h1>
                </RaurusEditable>
            </RaurusProvider>
        );

        const container = await mount(tree("first"));
        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable element");
        }

        await act(async () => {
            heading.textContent = "Edited first";
            heading.dispatchEvent(new Event("input", { bubbles: true }));
            await flush();
        });
        const first = api?.getById("first");

        expect(first).toMatchObject({
            content: "Edited first",
        });

        await act(async () => {
            root?.render(tree("second"));
            await flush();
        });

        expect({
            content: container.querySelector("h1")?.textContent,
            first: api?.getById("first"),
            second: api?.getById("second"),
        }).toStrictEqual({
            content: "Shared authored",
            first: {
                placeholder_id: "first",
                type: "text",
                content: "Edited first",
            },
            second: {
                placeholder_id: "second",
                type: "text",
                content: "Shared authored",
            },
        });
    });
});
