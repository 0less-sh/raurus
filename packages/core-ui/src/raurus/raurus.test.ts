import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import type { Data } from "@/placeholders";

import "../index";

interface ProviderApi {
    getById: (id: string) => Data | undefined;
    getEditMode: () => boolean;
    getEditingId: () => string | null;
    getSelectedId: () => string | null;
    resolveImage: (file: File) => Promise<string>;
    setEditMode: (value: boolean) => boolean;
    upsertPlaceholder: (id: string, data: Data) => void;
}

interface ProviderElement extends HTMLElement {
    api: ProviderApi;
    resolveImage?: (file: File) => string | Promise<string>;
}

const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
};

const query = (selector: string): HTMLElement => {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`Missing element: ${selector}`);
    }
    return element;
};

const queryProvider = (): ProviderElement => {
    const element = document.querySelector<ProviderElement>("raurus-provider");
    if (!element) {
        throw new Error("Missing element: raurus-provider");
    }
    return element;
};

const eventValue = (event: Event): unknown => {
    if (!(event instanceof CustomEvent)) {
        throw new TypeError("Expected a CustomEvent");
    }

    const detail: unknown = event.detail;
    if (typeof detail !== "object" || detail === null || !("value" in detail)) {
        throw new Error("Expected a detail.value payload");
    }

    return detail.value;
};

const mountProvider = async (attributes = "enable-edit") => {
    document.body.innerHTML = `
    <raurus-provider ${attributes}>
      <raurus-editable id="hero">
        <h1>Welcome</h1>
      </raurus-editable>
      <raurus-editable id="plain" plain-text>
        <p>Plain</p>
      </raurus-editable>
      <raurus-editable id="link">
        <a href="https://example.com">Example</a>
      </raurus-editable>
    </raurus-provider>
  `;

    await customElements.whenDefined("raurus-provider");
    await customElements.whenDefined("raurus-editable");
    await customElements.whenDefined("raurus-id-tooltip");
    await flush();

    return {
        hero: query('[data-raurus-id="hero"]'),
        link: query('[data-raurus-id="link"]'),
        plain: query('[data-raurus-id="plain"]'),
        provider: queryProvider(),
    };
};

describe("raurus", () => {
    beforeEach(() => {
        document.body.innerHTML = "";
        document.head.innerHTML = "";
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("registers elements and captures initial placeholder HTML", async () => {
        const { provider } = await mountProvider();

        expect(provider.api.getEditMode()).toBeTruthy();
        expect(provider.api.getById("hero")).toStrictEqual({
            placeholder_id: "hero",
            type: "text",
            content: "Welcome",
        });
    });

    it("keeps one tooltip and drawer when provider options change", async () => {
        const { provider } = await mountProvider();

        provider.setAttribute("enable-edit", "false");
        await flush();

        expect(document.querySelectorAll("raurus-id-tooltip")).toHaveLength(1);
        expect(document.querySelectorAll("raurus-drawer")).toHaveLength(1);
    });

    it("shows the drawer only in edit mode", async () => {
        const { provider } = await mountProvider("");
        const drawer = query("raurus-drawer");

        expect(drawer.hidden).toBeTruthy();

        provider.api.setEditMode(true);
        await flush();

        expect(drawer.hidden).toBeFalsy();
    });

    it("turns off edit mode when enable-edit is removed", async () => {
        const { hero, provider } = await mountProvider();

        hero.click();
        hero.click();
        await flush();
        expect(provider.api.getEditMode()).toBeTruthy();
        expect(hero.getAttribute("contenteditable")).toBe("true");

        provider.removeAttribute("enable-edit");
        await flush();

        expect({
            contenteditable: hero.getAttribute("contenteditable"),
            editMode: provider.api.getEditMode(),
            editing: Object.hasOwn(hero.dataset, "raurusEditing"),
            selected: Object.hasOwn(hero.dataset, "raurusSelected"),
        }).toStrictEqual({
            contenteditable: null,
            editMode: false,
            editing: false,
            selected: false,
        });
    });

    it("stores upserted placeholders by id", async () => {
        const { provider } = await mountProvider();

        provider.api.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "image",
            url: "https://example.com/image.png",
        });

        expect(provider.api.getById("hero")).toStrictEqual({
            placeholder_id: "hero",
            type: "image",
            url: "https://example.com/image.png",
        });
    });

    it("selects on the first click", async () => {
        const { hero, provider } = await mountProvider();

        hero.click();

        expect(provider.api.getSelectedId()).toBe("hero");
        expect(provider.api.getEditingId()).toBeNull();
        expect(Object.hasOwn(hero.dataset, "raurusSelected")).toBeTruthy();
        expect(Object.hasOwn(hero.dataset, "raurusEditing")).toBeFalsy();
    });

    it("mirrors text edits between the editable element and drawer", async () => {
        const { hero, provider } = await mountProvider();

        hero.click();
        await flush();

        const editor = query("[data-raurus-rich-text]");
        expect(editor).toBeTruthy();

        editor.innerHTML = "<strong>Drawer edit</strong>";
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();

        expect(hero.innerHTML).toBe("<strong>Drawer edit</strong>");
        expect(provider.api.getById("hero")).toMatchObject({
            type: "text",
            content: "<strong>Drawer edit</strong>",
        });

        hero.click();
        await flush();
        hero.innerHTML = "<em>Page edit</em>";
        hero.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();

        expect(editor.innerHTML).toBe("<em>Page edit</em>");
        expect(provider.api.getById("hero")).toMatchObject({
            type: "text",
            content: "<em>Page edit</em>",
        });
    });

    it("mirrors link text and href between the anchor and drawer", async () => {
        const { link, provider } = await mountProvider();

        link.click();
        await flush();

        const drawer = query("raurus-drawer");
        expect(drawer.querySelector('[data-raurus-form="link"]')).toBeTruthy();
        const inputs = [
            ...drawer.querySelectorAll<HTMLInputElement>('input[type="text"]'),
        ];
        expect(inputs.map((input) => input.value)).toStrictEqual([
            "Example",
            "https://example.com",
        ]);

        const [textInput, linkInput] = inputs;
        if (textInput === undefined || linkInput === undefined) {
            throw new Error("Missing link inputs");
        }

        textInput.value = "Read the docs";
        textInput.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();
        expect(link.textContent).toBe("Read the docs");

        linkInput.value = "https://raurus.dev";
        linkInput.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();
        expect(link.getAttribute("href")).toBe("https://raurus.dev");
        expect(provider.api.getById("link")).toMatchObject({
            type: "link",
            link: "https://raurus.dev",
            text: "Read the docs",
        });
    });

    it("mirrors image file imports into the editable image and preview", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit>
                <raurus-editable id="cover">
                    <img src="data:image/svg+xml,%3Csvg/%3E" alt="Cover" />
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();

        const provider = queryProvider();
        provider.resolveImage = (file) => `https://cdn.example/${file.name}`;

        const cover = query('[data-raurus-id="cover"]');
        cover.click();
        await flush();

        const drawer = query("raurus-drawer");
        expect(drawer.querySelector('[data-raurus-form="image"]')).toBeTruthy();
        const preview = query("[data-raurus-image-preview]");
        expect(preview.getAttribute("src")).toBe(
            "data:image/svg+xml,%3Csvg/%3E"
        );

        const fileInput = query('input[type="file"]');
        if (!(fileInput instanceof HTMLInputElement)) {
            throw new TypeError("Missing image file input");
        }
        const file = new File(["image"], "cover.png", { type: "image/png" });
        const transfer = new DataTransfer();
        transfer.items.add(file);
        fileInput.files = transfer.files;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        await flush();

        expect(cover.getAttribute("src")).toBe("https://cdn.example/cover.png");
        expect(preview.getAttribute("src")).toBe(
            "https://cdn.example/cover.png"
        );
    });

    it("reads imported images as local data URLs by default", async () => {
        const { provider } = await mountProvider();
        const file = new File(["image"], "cover.png", { type: "image/png" });

        const url = await provider.api.resolveImage(file);

        expect(url).toMatch(/^data:image\/png;base64,/u);
    });

    it("chooses the drawer side opposite the selected element", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit>
                <raurus-editable id="top">
                    <h1 style="margin: 0">Top content</h1>
                </raurus-editable>
                <raurus-editable id="right">
                    <p style="margin: 0; position: absolute; right: 0; top: 50%">
                        Right content
                    </p>
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();

        const drawer = query("raurus-drawer");
        query('[data-raurus-id="top"]').click();
        await flush();
        expect(drawer.dataset["raurusSide"]).toBe("bottom");

        const right = query('[data-raurus-id="right"]');
        right.click();
        await flush();
        expect(drawer.dataset["raurusSide"]).toBe("left");
    });

    it("renders a submit button when a placeholder is selected", async () => {
        const { hero } = await mountProvider();
        const drawer = query("raurus-drawer");

        expect(
            drawer
                .querySelector("[data-raurus-drawer-footer]")
                ?.hasAttribute("hidden")
        ).toBeTruthy();

        hero.click();
        await flush();

        const footer = drawer.querySelector("[data-raurus-drawer-footer]");
        const submit = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-submit]"
        );

        expect(footer?.hasAttribute("hidden")).toBeFalsy();
        expect(submit?.type).toBe("button");
        expect(submit?.textContent).toBe("Save changes");
    });

    it("drags the drawer from its top-left header handle", async () => {
        const { hero } = await mountProvider();
        const drawer = query("raurus-drawer");

        hero.click();
        await flush();

        const header = query("[data-raurus-drawer-header]");
        const handle = header.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-handle]"
        );
        if (!(handle instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer handle");
        }

        expect(header.firstElementChild?.contains(handle)).toBeTruthy();
        expect(handle.type).toBe("button");

        const before = drawer.getBoundingClientRect();
        const expectedLeft = Math.max(16, before.left - 40);
        const expectedTop = Math.max(16, before.top - 40);
        handle.dispatchEvent(
            new PointerEvent("pointerdown", {
                bubbles: true,
                button: 0,
                clientX: 500,
                clientY: 300,
            })
        );
        document.dispatchEvent(
            new PointerEvent("pointermove", {
                bubbles: true,
                clientX: 460,
                clientY: 260,
            })
        );
        document.dispatchEvent(
            new PointerEvent("pointerup", {
                bubbles: true,
                clientX: 460,
                clientY: 260,
            })
        );
        await flush();

        expect({
            bottom: drawer.style.bottom,
            dragged: Object.hasOwn(drawer.dataset, "raurusDragged"),
            dragging: Object.hasOwn(drawer.dataset, "raurusDragging"),
            left: drawer.style.left,
            right: drawer.style.right,
            top: drawer.style.top,
            translate: drawer.style.translate,
        }).toStrictEqual({
            bottom: "auto",
            dragged: true,
            dragging: false,
            left: `${expectedLeft}px`,
            right: "auto",
            top: `${expectedTop}px`,
            translate: "none",
        });

        handle.dispatchEvent(
            new PointerEvent("pointerdown", {
                bubbles: true,
                button: 0,
                clientX: 500,
                clientY: 300,
            })
        );
        document.dispatchEvent(
            new PointerEvent("pointermove", {
                bubbles: true,
                clientX: -10_000,
                clientY: -10_000,
            })
        );
        document.dispatchEvent(
            new PointerEvent("pointerup", {
                bubbles: true,
                clientX: -10_000,
                clientY: -10_000,
            })
        );
        await flush();

        expect([drawer.style.left, drawer.style.top]).toStrictEqual([
            "16px",
            "16px",
        ]);
    });

    it("keeps the selection when pressing inside the drawer", async () => {
        const { hero, provider } = await mountProvider();
        const drawer = query("raurus-drawer");

        hero.click();
        await flush();
        drawer.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, cancelable: true })
        );

        expect(provider.api.getSelectedId()).toBe("hero");

        document.body.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, cancelable: true })
        );
        expect(provider.api.getSelectedId()).toBeNull();
    });

    it("edits on the second click", async () => {
        const { hero, provider } = await mountProvider();

        hero.click();
        hero.click();
        await flush();

        expect(provider.api.getEditingId()).toBe("hero");
        expect(Object.hasOwn(hero.dataset, "raurusEditing")).toBeTruthy();
        expect(hero.getAttribute("contenteditable")).toBe("true");
        expect(document.activeElement).toBe(hero);
    });

    it("stops editing on blur", async () => {
        const { hero, provider } = await mountProvider();

        hero.click();
        hero.click();
        await flush();
        hero.blur();

        expect(provider.api.getEditingId()).toBeNull();
        expect(hero.hasAttribute("contenteditable")).toBeFalsy();
    });

    it("plain-text editing uses plaintext-only contenteditable", async () => {
        const { plain, provider } = await mountProvider();

        plain.click();
        plain.click();

        expect(provider.api.getEditingId()).toBe("plain");
        expect(plain.getAttribute("contenteditable")).toBe("plaintext-only");
    });

    it("link clicks do not navigate while editing mode is on", async () => {
        const { link, provider } = await mountProvider();

        const event = new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
        });
        link.dispatchEvent(event);

        expect(event.defaultPrevented).toBeTruthy();
        expect(provider.api.getSelectedId()).toBe("link");
    });

    it("view mode ignores editable clicks", async () => {
        const { hero, provider } = await mountProvider("");

        expect(provider.api.getEditMode()).toBeFalsy();
        hero.click();

        expect(provider.api.getSelectedId()).toBeNull();
        expect(provider.api.getEditingId()).toBeNull();
        expect(hero.hasAttribute("contenteditable")).toBeFalsy();
    });

    it("deselects and stops editing when pressing outside", async () => {
        const { hero, provider } = await mountProvider();

        hero.click();
        hero.click();
        expect(provider.api.getEditingId()).toBe("hero");

        document.body.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, cancelable: true })
        );

        expect(provider.api.getSelectedId()).toBeNull();
        expect(provider.api.getEditingId()).toBeNull();
    });

    it("shows the id tooltip for the hovered editable element", async () => {
        const { hero, provider } = await mountProvider();
        const tooltip = query("raurus-id-tooltip");

        expect(tooltip.hidden).toBeTruthy();

        hero.dispatchEvent(new MouseEvent("mouseenter"));
        await flush();

        expect(provider.api.getSelectedId()).toBeNull();
        expect(tooltip.hidden).toBeFalsy();
        expect(tooltip.textContent).toBe("hero");

        hero.dispatchEvent(new MouseEvent("mouseleave"));
        await flush();
        expect(tooltip.hidden).toBeTruthy();
    });

    it("emits placeholder change events", async () => {
        const { provider } = await mountProvider();
        const values: unknown[] = [];

        provider.addEventListener("placeholderchange", (event) => {
            values.push(eventValue(event));
        });

        provider.api.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Updated",
        });

        expect(values).toStrictEqual([
            {
                placeholder_id: "hero",
                type: "text",
                content: "Updated",
            },
        ]);
    });

    it("emits selection and editing change events", async () => {
        const { hero, provider } = await mountProvider();
        const selectedValues: unknown[] = [];
        const editingValues: unknown[] = [];

        provider.addEventListener("selectedchange", (event) => {
            selectedValues.push(eventValue(event));
        });
        provider.addEventListener("editingchange", (event) => {
            editingValues.push(eventValue(event));
        });

        hero.click();
        hero.click();
        await flush();

        expect(selectedValues.at(-1)).toStrictEqual(["hero"]);
        expect(editingValues.at(-1)).toBe("hero");
    });

    it("switches edit mode through the API when not fixed by the attribute", async () => {
        const { hero, provider } = await mountProvider("");
        const modes: unknown[] = [];

        provider.addEventListener("editmodechange", (event) => {
            modes.push(eventValue(event));
        });

        expect(provider.api.setEditMode(true)).toBeTruthy();
        expect(provider.api.getEditMode()).toBeTruthy();
        expect(modes).toStrictEqual([true]);

        hero.click();
        expect(provider.api.getSelectedId()).toBe("hero");
    });
});
