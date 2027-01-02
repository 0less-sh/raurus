import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vite-plus/test";
import { createApp, h, nextTick, shallowRef } from "vue";
import type { App } from "vue";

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
    await nextTick();
    await Promise.resolve();
    await nextTick();
};

describe("raurus vue", () => {
    let app: App | undefined;

    const mount = async (render: () => ReturnType<typeof h>) => {
        const container = document.createElement("div");
        document.body.append(container);

        const current = createApp({
            setup() {
                return render;
            },
        });

        current.mount(container);
        app = current;
        await flush();

        return container;
    };

    beforeEach(() => {
        document.body.innerHTML = "";
    });

    afterEach(() => {
        if (app) {
            app.unmount();
            app = undefined;
        }

        document.body.innerHTML = "";
    });

    it("selects and edits an editable child in edit mode", async () => {
        const container = await mount(() =>
            h(RaurusProvider, { enableEdit: true }, () => [
                h(RaurusEditable, { id: "hero" }, () => h("h1", "Welcome")),
            ])
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        expect(heading.dataset["raurusId"]).toBe("hero");
        expect(Object.hasOwn(heading.dataset, "raurusSelected")).toBeFalsy();

        heading.click();
        await flush();

        expect(Object.hasOwn(heading.dataset, "raurusSelected")).toBeTruthy();

        heading.click();
        await flush();

        expect(heading.getAttribute("contenteditable")).toBe("true");
    });

    it("renders categorized editable components with string and inline children", async () => {
        let api: RaurusContextValue | undefined;

        const Capture = {
            setup() {
                api = useRaurus();

                return () => null;
            },
        };

        const container = await mount(() =>
            h(RaurusProvider, { enableEdit: true }, () => [
                h(Capture),
                h(
                    RaurusEditableText,
                    { as: "h1", class: "hero-title", id: "title" },
                    () => [h("span", "Welcome"), " ", h("b", "back")]
                ),
                h(
                    RaurusEditableText,
                    { as: "p", class: "hero-subtitle", id: "subtitle" },
                    () => "Subtitle"
                ),
                h(RaurusEditableImage, {
                    alt: "Cover",
                    class: "hero-image",
                    id: "image",
                    src: "https://cdn.example/authored.png",
                }),
                h(
                    RaurusEditableLink,
                    {
                        class: "hero-link",
                        href: "https://example.com",
                        id: "link",
                    },
                    () => "Learn more"
                ),
            ])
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

        heading.click();
        heading.click();
        await flush();

        expect(heading.getAttribute("contenteditable")).toBe("true");
    });

    it("renders stored categorized placeholders with component styling", async () => {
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

        const container = await mount(() =>
            h(RaurusProvider, { initialPlaceholders: placeholders }, () => [
                h(
                    RaurusEditableText,
                    { as: "h1", class: "hero-title", id: "hero" },
                    () => "Authored heading"
                ),
                h(RaurusEditableImage, {
                    alt: "Cover",
                    class: "hero-image",
                    id: "cover",
                    src: "https://cdn.example/authored.png",
                }),
                h(
                    RaurusEditableLink,
                    {
                        class: "hero-link",
                        id: "link",
                        href: "https://example.com",
                    },
                    () => "Authored link"
                ),
            ])
        );

        expect({
            heading: container.querySelector("h1")?.innerHTML,
            headingClass: container.querySelector("h1")?.className,
            image: container.querySelector("img")?.getAttribute("src"),
            imageAlt: container.querySelector("img")?.getAttribute("alt"),
            link: container.querySelector("a")?.textContent,
            linkClass: container.querySelector("a")?.className,
            href: container.querySelector("a")?.getAttribute("href"),
        }).toStrictEqual({
            heading: "<em>Stored heading</em>",
            headingClass: "hero-title",
            image: "https://cdn.example/stored.png",
            imageAlt: "Stored cover",
            link: "Stored link",
            linkClass: "hero-link",
            href: "https://raurus.dev",
        });
    });

    it("exposes provider state and api through useRaurus", async () => {
        let api: RaurusContextValue | undefined;

        const Status = {
            setup() {
                api = useRaurus();

                return () =>
                    h(
                        "output",
                        { "data-testid": "mode" },
                        api?.editMode === true ? "ON" : "OFF"
                    );
            },
        };

        const container = await mount(() =>
            h(RaurusProvider, {}, () => [h(Status)])
        );

        const status = container.querySelector("[data-testid='mode']");

        expect(status?.textContent).toBe("OFF");
        expect(api?.getEditMode()).toBeFalsy();

        api?.setEditMode(true);
        await flush();

        expect(status?.textContent).toBe("ON");
        expect(api?.getEditMode()).toBeTruthy();

        api?.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Welcome",
        });

        expect(api?.getById("hero")).toMatchObject({ content: "Welcome" });
    });

    it("renders the mirrored drawer for the selected editable", async () => {
        const container = await mount(() =>
            h(RaurusProvider, { enableEdit: true }, () => [
                h(RaurusEditable, { id: "hero" }, () => h("h1", "Welcome")),
            ])
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        heading.click();
        await flush();

        const editor = container.querySelector<HTMLElement>(
            "[data-raurus-rich-text]"
        );

        if (!editor) {
            throw new Error("Missing drawer rich text editor");
        }

        expect(editor.innerHTML).toBe("Welcome");

        editor.innerHTML = "<strong>Drawer edit</strong>";
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();

        expect(heading.innerHTML).toBe("<strong>Drawer edit</strong>");
    });

    it("forwards Admin surface capability and Drawer copy options", async () => {
        const container = await mount(() =>
            h(
                RaurusProvider,
                {
                    enableEdit: true,
                    hasAdminSurface: false,
                    drawerHint: "Local browser draft",
                },
                () => [
                    h(RaurusEditable, { id: "hero" }, () => h("h1", "Welcome")),
                ]
            )
        );

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable heading");
        }

        heading.click();
        await flush();

        const drawer = container.querySelector<HTMLElement>(
            "[data-raurus-drawer]"
        );

        expect({
            dashboardHidden: drawer?.querySelector<HTMLElement>(
                "[data-raurus-drawer-dashboard]"
            )?.hidden,
            logoutHidden: drawer?.querySelector<HTMLElement>(
                "[data-raurus-drawer-logout-form]"
            )?.hidden,
            hint: drawer?.querySelector<HTMLElement>(
                "[data-raurus-drawer-hint]"
            )?.textContent,
        }).toStrictEqual({
            dashboardHidden: true,
            logoutHidden: true,
            hint: "Local browser draft",
        });
    });

    it("gives placeholderId precedence over id", async () => {
        let api: RaurusContextValue | undefined;

        const Capture = {
            setup() {
                api = useRaurus();

                return () => null;
            },
        };

        const container = await mount(() =>
            h(RaurusProvider, { enableEdit: true }, () => [
                h(Capture),
                h(
                    RaurusEditable,
                    { id: "from-id", placeholderId: "from-placeholder" },
                    () => h("h1", "Precedence")
                ),
            ])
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
        }).toStrictEqual({
            dataId: "from-placeholder",
            domId: "from-placeholder",
            placeholder: {
                placeholder_id: "from-placeholder",
                type: "text",
                content: "Precedence",
            },
            idPlaceholder: undefined,
        });
    });

    it("forwards placeholder change and image resolver options", async () => {
        const changes: { reason: string; type: string }[] = [];
        let api: RaurusContextValue | undefined;

        const Capture = {
            setup() {
                api = useRaurus();

                return () => null;
            },
        };

        await mount(() =>
            h(
                RaurusProvider,
                {
                    enableEdit: true,
                    onPlaceholderChange: (data, details) => {
                        changes.push({
                            reason: details.reason,
                            type: data.type,
                        });
                    },
                    resolveImage: (file: File) =>
                        `https://cdn.example/${file.name}`,
                },
                () => [
                    h(Capture),
                    h(RaurusEditable, { id: "hero" }, () => h("h1", "Welcome")),
                ]
            )
        );

        expect(changes.at(-1)).toStrictEqual({
            reason: "capture",
            type: "text",
        });

        const file = new File(["image"], "cover.png", { type: "image/png" });

        await expect(api?.resolveImage(file)).resolves.toBe(
            "https://cdn.example/cover.png"
        );
    });

    it("renders non-target siblings next to the editable target", async () => {
        const container = await mount(() =>
            h(RaurusProvider, { enableEdit: true }, () => [
                h(RaurusEditable, { id: "hero" }, () => [
                    h("h1", "Target heading"),
                    h("p", { "data-sibling": "true" }, "Sibling copy"),
                ]),
            ])
        );

        expect({
            heading: container.querySelector("h1")?.textContent,
            sibling: container.querySelector("[data-sibling]")?.textContent,
        }).toStrictEqual({
            heading: "Target heading",
            sibling: "Sibling copy",
        });
    });

    it("resets initial data and recaptures when the placeholder id changes in place", async () => {
        let api: RaurusContextValue | undefined;
        const id = shallowRef("first");

        const Capture = {
            setup() {
                api = useRaurus();

                return () => null;
            },
        };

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

        const container = document.createElement("div");
        document.body.append(container);

        const current = createApp({
            setup() {
                return () =>
                    h(
                        RaurusProvider,
                        { enableEdit: true, initialPlaceholders },
                        () => [
                            h(Capture),
                            h(RaurusEditable, { id: id.value }, () =>
                                h("h1", "Second authored")
                            ),
                        ]
                    );
            },
        });

        current.mount(container);
        app = current;
        await flush();

        expect(container.querySelector("h1")?.textContent).toBe("Stored first");

        id.value = "second";
        await flush();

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
        const id = shallowRef("first");

        const Capture = {
            setup() {
                api = useRaurus();

                return () => null;
            },
        };

        const container = document.createElement("div");
        document.body.append(container);

        const current = createApp({
            setup() {
                return () =>
                    h(RaurusProvider, { enableEdit: true }, () => [
                        h(Capture),
                        h(RaurusEditable, { id: id.value }, () =>
                            h("h1", "Shared authored")
                        ),
                    ]);
            },
        });

        current.mount(container);
        app = current;
        await flush();

        const heading = container.querySelector<HTMLElement>("h1");

        if (!heading) {
            throw new Error("Missing editable element");
        }

        heading.textContent = "Edited first";
        heading.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();

        expect(api?.getById("first")).toMatchObject({
            content: "Edited first",
        });

        id.value = "second";
        await flush();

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

    it("treats empty ids as omitted and restores authored content after replacement", async () => {
        let api: RaurusContextValue | undefined;

        const initialPlaceholders = shallowRef<Map<string, Data> | undefined>(
            undefined
        );

        const Capture = {
            setup() {
                api = useRaurus();

                return () => null;
            },
        };

        const warnSpy = vi.spyOn(console, "warn");

        try {
            const container = document.createElement("div");
            document.body.append(container);

            const current = createApp({
                setup() {
                    return () => {
                        const placeholders =
                            initialPlaceholders.value === undefined
                                ? {}
                                : {
                                      initialPlaceholders:
                                          initialPlaceholders.value,
                                  };

                        return h(
                            RaurusProvider,
                            { enableEdit: true, ...placeholders },
                            () => [
                                h(Capture),
                                h(RaurusEditable, { id: "" }, () =>
                                    h("h1", "Empty id")
                                ),
                                h(RaurusEditable, { id: "hero" }, () =>
                                    h("p", "Authored hero")
                                ),
                            ]
                        );
                    };
                },
            });

            current.mount(container);
            app = current;
            await flush();

            const heading = container.querySelector("h1");
            const paragraph = container.querySelector("p");

            if (!heading || !paragraph) {
                throw new Error("Missing editable elements");
            }

            expect(heading.dataset["raurusVisible"]).toBeUndefined();
            expect(
                warnSpy.mock.calls.some((args) =>
                    args.map(String).join(" ").includes("missing a stable id")
                )
            ).toBeTruthy();

            initialPlaceholders.value = new Map([
                [
                    "hero",
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "Stored hero",
                    },
                ],
            ]);
            await flush();

            expect(paragraph.textContent).toBe("Stored hero");

            initialPlaceholders.value = new Map();
            await flush();

            expect(paragraph.textContent).toBe("Authored hero");
            expect(api?.getById("hero")).toMatchObject({
                placeholder_id: "hero",
                content: "Authored hero",
            });
        } finally {
            warnSpy.mockRestore();
        }
    });

    it("warns for missing and duplicate placeholder ids in development", async () => {
        const warnSpy = vi.spyOn(console, "warn");
        let warnings: string[] = [];

        try {
            await mount(() =>
                h(RaurusProvider, { enableEdit: true }, () => [
                    h(RaurusEditable, {}, () => h("h1", "No stable id")),
                    h(RaurusEditable, { id: "duplicate" }, () =>
                        h("p", "First")
                    ),
                    h(RaurusEditable, { id: "duplicate" }, () =>
                        h("p", "Second")
                    ),
                ])
            );
            warnings = warnSpy.mock.calls.map((args) =>
                args.map(String).join(" ")
            );
        } finally {
            warnSpy.mockRestore();
        }

        expect(
            warnings.some((w) => w.includes("missing a stable id"))
        ).toBeTruthy();
        expect(
            warnings.some((w) =>
                w.includes('Duplicate placeholder id "duplicate"')
            )
        ).toBeTruthy();
    });
});
