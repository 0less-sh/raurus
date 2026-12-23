import { act } from "react";
import type { ReactNode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { renderToString } from "react-dom/server.browser";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { RaurusEditable, RaurusProvider, useRaurus } from "../index";
import type { Data, RaurusContextValue } from "../index";

const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
};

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
                    <img alt="Cover" src="https://cdn.example/authored.png" />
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
            hasAuthoredImage: markup.includes(
                "https://cdn.example/authored.png"
            ),
            hasStoredLink: markup.includes("Stored link"),
            hasStoredHref: markup.includes("https://raurus.dev"),
        }).toStrictEqual({
            hasStoredHeading: true,
            hasAuthoredHeading: false,
            hasStoredImage: true,
            hasAuthoredImage: false,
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
            link: container.querySelector("a")?.textContent,
            href: container.querySelector("a")?.getAttribute("href"),
        }).toStrictEqual({
            heading: "<em>Stored heading</em>",
            image: "https://cdn.example/stored.png",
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
        const originalWarn = console.warn;
        const warnings: string[] = [];
        console.warn = (...args: unknown[]) => {
            warnings.push(args.map(String).join(" "));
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
        } finally {
            console.warn = originalWarn;
        }

        expect(
            warnings.some((warning) => warning.includes("missing a stable id"))
        ).toBeTruthy();
        expect(
            warnings.some((warning) =>
                warning.includes('Duplicate placeholder id "duplicate"')
            )
        ).toBeTruthy();
    });
});
