import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import type { Data } from "@/ui/placeholders";

import { THEME_ATTRIBUTE, THEME_ENUM, THEME_STORAGE_KEY } from "../../index";

const DRAWER_MODE_STORAGE_KEY = "raurus.drawer.mode";
const DRAWER_POSITION_STORAGE_KEY = "raurus.drawer.position";
const DRAWER_SIZE_STORAGE_KEY = "raurus.drawer.size";

interface ProviderApi {
    getById: (id: string) => Data | undefined;
    select: (id: string) => void;
    getCanEdit: () => boolean;
    getEditMode: () => boolean;
    getEditingId: () => string | null;
    getPlaceholderIds: () => string[];
    getSelectedId: () => string | null;
    replacePlaceholders: (next: Map<string, Data>) => void;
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

const waitForFrame = async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    requestAnimationFrame(() => {
        resolve(undefined);
    });
    await promise;
};

const readStoredJson = (key: string) => {
    const stored = localStorage.getItem(key);

    // SAFETY: JSON.parse returns an arbitrary JSON value; tests only compare the parsed structure.
    return stored === null ? null : (JSON.parse(stored) as unknown);
};

const readThemeButtonState = (button: HTMLButtonElement) => ({
    role: button.getAttribute("role"),
    text: button.textContent,
    icon: button.querySelector("svg")?.dataset["raurusIcon"],
    label: button.getAttribute("aria-label"),
    title: button.title,
    themeAttribute: document.documentElement.getAttribute(THEME_ATTRIBUTE),
    appDark: document.documentElement.classList.contains("dark"),
    stored: localStorage.getItem(THEME_STORAGE_KEY),
});

const query = (selector: string) => {
    const element = document.querySelector<HTMLElement>(selector);

    if (!element) {
        throw new Error(`Missing element: ${selector}`);
    }

    return element;
};

const queryProvider = () => {
    const element = document.querySelector<ProviderElement>("raurus-provider");

    if (!element) {
        throw new Error("Missing element: raurus-provider");
    }

    return element;
};

const injectDrawerStyles = () => {
    const style = document.createElement("style");
    style.textContent =
        "[data-raurus-drawer]{position:fixed;width:360px;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);box-sizing:border-box;} [data-raurus-drawer] *{box-sizing:border-box;}";
    document.head.append(style);
};

const adjacentToTarget = (
    side: string | undefined,
    drawerRect: DOMRect,
    targetRect: DOMRect
) => {
    if (side === "right") {
        return Math.abs(drawerRect.left - (targetRect.right + 12)) <= 1;
    }

    if (side === "left") {
        return Math.abs(drawerRect.right - (targetRect.left - 12)) <= 1;
    }

    if (side === "bottom") {
        return Math.abs(drawerRect.top - (targetRect.bottom + 12)) <= 1;
    }

    if (side === "top") {
        return Math.abs(drawerRect.bottom - (targetRect.top - 12)) <= 1;
    }

    return false;
};

const overlapsTarget = (drawerRect: DOMRect, targetRect: DOMRect) =>
    drawerRect.left < targetRect.right &&
    drawerRect.right > targetRect.left &&
    drawerRect.top < targetRect.bottom &&
    drawerRect.bottom > targetRect.top;

interface EventDetailPayload {
    readonly value: unknown;
}

const isEventDetailPayload = (value: unknown): value is EventDetailPayload => {
    if (typeof value !== "object" || value === null) {
        return false;
    }

    return "value" in value;
};

const eventValue = (event: Event) => {
    if (!(event instanceof CustomEvent)) {
        throw new TypeError("Expected a CustomEvent");
    }

    const detail: unknown = event.detail;

    if (!isEventDetailPayload(detail)) {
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
        document.documentElement.classList.remove("dark");
        document.documentElement.removeAttribute(THEME_ATTRIBUTE);
        window.scrollTo(0, 0);
        localStorage.removeItem(DRAWER_MODE_STORAGE_KEY);
        localStorage.removeItem(DRAWER_POSITION_STORAGE_KEY);
        localStorage.removeItem(DRAWER_SIZE_STORAGE_KEY);
        localStorage.removeItem(THEME_STORAGE_KEY);
    });

    afterEach(() => {
        document.body.innerHTML = "";
        document.documentElement.classList.remove("dark");
        document.documentElement.removeAttribute(THEME_ATTRIBUTE);
        localStorage.removeItem(DRAWER_MODE_STORAGE_KEY);
        localStorage.removeItem(DRAWER_POSITION_STORAGE_KEY);
        localStorage.removeItem(DRAWER_SIZE_STORAGE_KEY);
        localStorage.removeItem(THEME_STORAGE_KEY);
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

    it("exits edit mode when can-edit is revoked", async () => {
        const { hero, provider } = await mountProvider("");
        const launcher = query("raurus-launcher");
        const drawer = query("raurus-drawer");
        provider.setAttribute("can-edit", "true");
        await flush();
        launcher.querySelector<HTMLButtonElement>("button")?.click();
        await flush();
        hero.click();
        hero.click();
        await flush();

        expect(provider.api.getEditMode()).toBeTruthy();
        expect(hero.getAttribute("contenteditable")).toBe("true");

        provider.setAttribute("can-edit", "false");
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            selectedId: provider.api.getSelectedId(),
            editingId: provider.api.getEditingId(),
            contenteditable: hero.getAttribute("contenteditable"),
            launcherHidden: launcher.hidden,
            drawerHidden: drawer.hidden,
        }).toStrictEqual({
            editMode: false,
            selectedId: null,
            editingId: null,
            contenteditable: null,
            launcherHidden: true,
            drawerHidden: true,
        });
    });

    it("stores upserted placeholders by id", async () => {
        const { provider } = await mountProvider();

        provider.api.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "image",
            url: "https://example.com/image.png",
            alt: "Example image",
        });

        expect(provider.api.getById("hero")).toStrictEqual({
            placeholder_id: "hero",
            type: "image",
            url: "https://example.com/image.png",
            alt: "Example image",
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

    it("focuses an editable at the clicked caret position", async () => {
        const { hero } = await mountProvider();
        hero.click();
        await flush();

        const text = hero.firstChild;

        if (!(text instanceof Text)) {
            throw new TypeError("Missing editable text node");
        }

        const range = document.createRange();
        range.setStart(text, 3);
        range.setEnd(text, 4);
        const rect = range.getBoundingClientRect();
        hero.dispatchEvent(
            new MouseEvent("click", {
                bubbles: true,
                clientX: rect.left + 1,
                clientY: rect.top + rect.height / 2,
            })
        );
        await waitForFrame();
        await waitForFrame();

        const selection = window.getSelection();

        expect({
            active: document.activeElement === hero,
            contenteditable: hero.getAttribute("contenteditable"),
            offset: selection?.anchorOffset,
            textLength: hero.textContent?.length,
        }).toStrictEqual({
            active: true,
            contenteditable: "true",
            offset: 3,
            textLength: 7,
        });
    });

    it("keeps the drawer rich text caret when typing in the middle", async () => {
        const { hero } = await mountProvider();
        hero.click();
        await flush();

        const editor = query("[data-raurus-rich-text]");
        editor.focus();
        const initialText = editor.firstChild;

        if (!(initialText instanceof Text)) {
            throw new TypeError("Missing rich text node");
        }

        initialText.data = "WelXcome";
        const text = editor.firstChild;

        if (!(text instanceof Text)) {
            throw new TypeError("Missing updated rich text node");
        }

        const range = document.createRange();
        range.setStart(text, 4);
        range.collapse(true);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);

        editor.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();

        expect({
            content: editor.textContent,
            offset: window.getSelection()?.anchorOffset,
        }).toStrictEqual({
            content: "WelXcome",
            offset: 4,
        });
    });

    it("keeps focused drawer content when a self-echo sync matches the committed content", async () => {
        const { hero } = await mountProvider();
        hero.click();
        await flush();

        const editor = query("[data-raurus-rich-text]");
        editor.focus();
        editor.innerHTML = "<span>Welcome</span>";

        hero.click();
        await flush();

        expect(editor.innerHTML).toBe("<span>Welcome</span>");
    });

    it("ignores stale drawer sync while committing editor input", async () => {
        const { hero, provider } = await mountProvider();
        hero.click();
        await flush();

        const editor = query("[data-raurus-rich-text]");
        editor.focus();
        provider.addEventListener("placeholderchange", () => {
            Reflect.set(provider, "saveStatus", "saving");
        });

        editor.innerHTML = "i&nbsp;";
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();

        expect({
            drawer: editor.innerHTML,
            page: hero.innerHTML,
        }).toStrictEqual({
            drawer: "i&nbsp;",
            page: "i&nbsp;",
        });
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

    it("recaptures missing editable placeholders when replacing placeholder data", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit>
                <raurus-editable id="cover">
                    <img src="https://cdn.example/cover.png" alt="Cover" />
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();

        const provider = queryProvider();
        provider.api.replacePlaceholders(new Map());

        expect(provider.api.getById("cover")).toStrictEqual({
            placeholder_id: "cover",
            type: "image",
            url: "https://cdn.example/cover.png",
            alt: "Cover",
        });
    });

    it("restores captured authored defaults when replacing draft overrides with published data", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit>
                <raurus-editable id="hero">
                    <h1>Welcome</h1>
                </raurus-editable>
                <raurus-editable id="cover">
                    <img src="https://cdn.example/cover.png" alt="Cover" />
                </raurus-editable>
                <raurus-editable id="link">
                    <a href="https://example.com">Example</a>
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();

        const provider = queryProvider();
        const hero = query('[data-raurus-id="hero"]');
        const cover = query('[data-raurus-id="cover"]');
        const link = query('[data-raurus-id="link"]');
        provider.api.upsertPlaceholder("hero", {
            placeholder_id: "hero",
            type: "text",
            content: "Edited",
        });
        provider.api.upsertPlaceholder("cover", {
            placeholder_id: "cover",
            type: "image",
            url: "https://cdn.example/edited.png",
            alt: "Edited cover",
        });
        provider.api.upsertPlaceholder("link", {
            placeholder_id: "link",
            type: "link",
            link: "https://raurus.dev",
            text: "Changed",
        });
        await flush();

        expect({
            heading: hero.textContent,
            image: cover.getAttribute("src"),
            imageAlt: cover.getAttribute("alt"),
            linkText: link.textContent,
            linkHref: link.getAttribute("href"),
        }).toStrictEqual({
            heading: "Edited",
            image: "https://cdn.example/edited.png",
            imageAlt: "Edited cover",
            linkText: "Changed",
            linkHref: "https://raurus.dev",
        });

        provider.api.replacePlaceholders(new Map());

        expect({
            heading: hero.textContent,
            image: cover.getAttribute("src"),
            imageAlt: cover.getAttribute("alt"),
            linkText: link.textContent,
            linkHref: link.getAttribute("href"),
            placeholders: [
                provider.api.getById("hero"),
                provider.api.getById("cover"),
                provider.api.getById("link"),
            ],
        }).toStrictEqual({
            heading: "Welcome",
            image: "https://cdn.example/cover.png",
            imageAlt: "Cover",
            linkText: "Example",
            linkHref: "https://example.com",
            placeholders: [
                {
                    placeholder_id: "hero",
                    type: "text",
                    content: "Welcome",
                },
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: "https://cdn.example/cover.png",
                    alt: "Cover",
                },
                {
                    placeholder_id: "link",
                    type: "link",
                    link: "https://example.com",
                    text: "Example",
                },
            ],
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
        const frame = query("[data-raurus-image-frame]");
        const preview = query("[data-raurus-image-preview]");
        const replace = query("[data-raurus-image-replace]");
        const remove = query("[data-raurus-image-remove]");
        const fileInput = query('input[type="file"]');

        if (!(fileInput instanceof HTMLInputElement)) {
            throw new TypeError("Missing image file input");
        }

        expect({
            frameContainsPreview: frame.contains(preview),
            frameContainsReplace: frame.contains(replace),
            frameContainsRemove: frame.contains(remove),
            form: Boolean(drawer.querySelector('[data-raurus-form="image"]')),
            inputHidden: fileInput.hidden,
            previewSrc: preview.getAttribute("src"),
            removeIcon: remove.querySelector("svg")?.dataset["raurusIcon"],
            replaceText: replace.textContent,
        }).toStrictEqual({
            frameContainsPreview: true,
            frameContainsReplace: true,
            frameContainsRemove: true,
            form: true,
            inputHidden: true,
            previewSrc: "data:image/svg+xml,%3Csvg/%3E",
            removeIcon: "trash",
            replaceText: "Replace image",
        });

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

    it("removes the selected image from the drawer without confirmation", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit>
                <raurus-editable id="cover">
                    <img src="https://cdn.example/cover.png" alt="Cover" />
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();

        const provider = queryProvider();
        const changes: unknown[] = [];
        provider.addEventListener("placeholderchange", (event) => {
            changes.push(eventValue(event));
        });

        const cover = query('[data-raurus-id="cover"]');
        cover.click();
        await flush();

        const drawer = query("raurus-drawer");
        const frame = query("[data-raurus-image-frame]");

        const replace = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-image-replace]"
        );

        const remove = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-image-remove]"
        );

        if (
            !(replace instanceof HTMLButtonElement) ||
            !(remove instanceof HTMLButtonElement)
        ) {
            throw new TypeError("Missing image action buttons");
        }

        expect({
            frameContainsReplace: frame.contains(replace),
            frameContainsRemove: frame.contains(remove),
            icon: remove.querySelector("svg")?.dataset["raurusIcon"],
            label: remove.getAttribute("aria-label"),
            removeHidden: remove.hidden,
            replaceLabel: replace.getAttribute("aria-label"),
            replaceText: replace.textContent,
            text: remove.textContent,
        }).toStrictEqual({
            frameContainsReplace: true,
            frameContainsRemove: true,
            icon: "trash",
            label: "Remove image",
            removeHidden: false,
            replaceLabel: "Replace image",
            replaceText: "Replace image",
            text: "",
        });

        remove.click();
        await flush();

        expect({
            data: provider.api.getById("cover"),
            emptyHidden: query("[data-raurus-image-empty]").hidden,
            frameState: frame.dataset["raurusImageState"],
            hasSrc: cover.hasAttribute("src"),
            previewHidden: query("[data-raurus-image-preview]").hidden,
            removeHidden: remove.hidden,
            replaceLabel: replace.getAttribute("aria-label"),
            replaceText: replace.textContent,
            changes,
        }).toStrictEqual({
            data: {
                placeholder_id: "cover",
                type: "image",
                url: "",
                alt: "Cover",
            },
            emptyHidden: false,
            frameState: "empty",
            hasSrc: false,
            previewHidden: true,
            removeHidden: true,
            replaceLabel: "Import image",
            replaceText: "Import image",
            changes: [
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: "",
                    alt: "Cover",
                },
            ],
        });
    });

    it("edits image alt text and preserves it when replacing or removing the image", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit>
                <raurus-editable id="cover">
                    <img src="https://cdn.example/cover.png" alt="Cover" />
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

        const altInput = query("[data-raurus-image-alt]");

        if (!(altInput instanceof HTMLInputElement)) {
            throw new TypeError("Missing image alt text input");
        }

        const preview = query("[data-raurus-image-preview]");

        expect({
            altLabel: altInput
                .closest("label")
                ?.querySelector("[data-raurus-field-label]")?.textContent,
            altValue: altInput.value,
            previewAlt: preview.getAttribute("alt"),
            placeholder: provider.api.getById("cover"),
        }).toStrictEqual({
            altLabel: "Alt text",
            altValue: "Cover",
            previewAlt: "Cover",
            placeholder: {
                placeholder_id: "cover",
                type: "image",
                url: "https://cdn.example/cover.png",
                alt: "Cover",
            },
        });

        altInput.value = "Updated alt";
        altInput.dispatchEvent(new Event("input", { bubbles: true }));
        await flush();

        expect({
            alt: cover.getAttribute("alt"),
            previewAlt: preview.getAttribute("alt"),
            placeholder: provider.api.getById("cover"),
        }).toStrictEqual({
            alt: "Updated alt",
            previewAlt: "Updated alt",
            placeholder: {
                placeholder_id: "cover",
                type: "image",
                url: "https://cdn.example/cover.png",
                alt: "Updated alt",
            },
        });

        const fileInput = query('input[type="file"]');

        if (!(fileInput instanceof HTMLInputElement)) {
            throw new TypeError("Missing image file input");
        }

        const file = new File(["image"], "replacement.png", {
            type: "image/png",
        });

        const transfer = new DataTransfer();
        transfer.items.add(file);
        fileInput.files = transfer.files;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        await flush();
        await flush();

        expect({
            alt: cover.getAttribute("alt"),
            src: cover.getAttribute("src"),
            placeholder: provider.api.getById("cover"),
        }).toStrictEqual({
            alt: "Updated alt",
            src: "https://cdn.example/replacement.png",
            placeholder: {
                placeholder_id: "cover",
                type: "image",
                url: "https://cdn.example/replacement.png",
                alt: "Updated alt",
            },
        });

        query("[data-raurus-image-remove]").click();
        await flush();

        expect({
            alt: cover.getAttribute("alt"),
            placeholder: provider.api.getById("cover"),
        }).toStrictEqual({
            alt: "Updated alt",
            placeholder: {
                placeholder_id: "cover",
                type: "image",
                url: "",
                alt: "Updated alt",
            },
        });
    });

    it("reads imported images as local data URLs by default", async () => {
        const { provider } = await mountProvider();
        const file = new File(["image"], "cover.png", { type: "image/png" });

        const url = await provider.api.resolveImage(file);

        expect(url).toMatch(/^data:image\/png;base64,/u);
    });

    it("positions the drawer automatically near the selected element without clipping", async () => {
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
        injectDrawerStyles();
        await customElements.whenDefined("raurus-drawer");
        await flush();

        const drawer = query("raurus-drawer");
        const handle = query("[data-raurus-drawer-handle]");

        expect({
            mode: drawer.dataset["raurusMode"],
            handleHidden: handle.hidden,
            topWithinViewport:
                drawer.getBoundingClientRect().top >= 12 &&
                drawer.getBoundingClientRect().bottom <= innerHeight - 12,
        }).toStrictEqual({
            mode: "auto",
            handleHidden: true,
            topWithinViewport: true,
        });

        const top = query('[data-raurus-id="top"]');
        top.click();
        await flush();
        const topRect = top.getBoundingClientRect();
        const drawerRect = drawer.getBoundingClientRect();
        const topSide = drawer.dataset["raurusSide"];

        expect({
            mode: drawer.dataset["raurusMode"],
            hasSide: ["top", "right", "bottom", "left"].includes(topSide ?? ""),
            withinViewport:
                drawerRect.left >= 12 &&
                drawerRect.top >= 12 &&
                drawerRect.right <= innerWidth - 12 &&
                drawerRect.bottom <= innerHeight - 12,
            adjacentToTarget: adjacentToTarget(topSide, drawerRect, topRect),
            overlapsTarget: overlapsTarget(drawerRect, topRect),
        }).toStrictEqual({
            mode: "auto",
            hasSide: true,
            withinViewport: true,
            adjacentToTarget: true,
            overlapsTarget: false,
        });

        const right = query('[data-raurus-id="right"]');
        right.click();
        await flush();
        const rightRect = right.getBoundingClientRect();
        const rightDrawerRect = drawer.getBoundingClientRect();
        const rightSide = drawer.dataset["raurusSide"];

        expect({
            hasSide: ["top", "right", "bottom", "left"].includes(
                rightSide ?? ""
            ),
            insideViewport:
                rightDrawerRect.left >= 12 &&
                rightDrawerRect.right <= innerWidth - 12 &&
                rightDrawerRect.top >= 12 &&
                rightDrawerRect.bottom <= innerHeight - 12,
            adjacentToTarget: adjacentToTarget(
                rightSide,
                rightDrawerRect,
                rightRect
            ),
            overlapsTarget: overlapsTarget(rightDrawerRect, rightRect),
        }).toStrictEqual({
            hasSide: true,
            insideViewport: true,
            adjacentToTarget: true,
            overlapsTarget: false,
        });
    });

    it("scrolls the page to reveal an offscreen target in auto mode", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit>
                <div style="height: 1800px"></div>
                <raurus-editable id="far">
                    <p style="margin: 0">Far content</p>
                </raurus-editable>
            </raurus-provider>
        `;
        injectDrawerStyles();
        await customElements.whenDefined("raurus-drawer");
        await flush();

        const provider = queryProvider();
        const drawer = query("raurus-drawer");
        const far = query('[data-raurus-id="far"]');

        expect(far.getBoundingClientRect().top).toBeGreaterThan(innerHeight);

        provider.api.select("far");
        await flush();

        const targetRect = far.getBoundingClientRect();
        const drawerRect = drawer.getBoundingClientRect();

        expect({
            scrolled: window.scrollY > 0,
            targetVisible:
                targetRect.top >= 0 && targetRect.bottom <= innerHeight,
            drawerWithinViewport:
                drawerRect.left >= 12 &&
                drawerRect.top >= 12 &&
                drawerRect.right <= innerWidth - 12 &&
                drawerRect.bottom <= innerHeight - 12,
        }).toStrictEqual({
            scrolled: true,
            targetVisible: true,
            drawerWithinViewport: true,
        });
    });

    it("toggles between auto and draggable position modes with one menu button", async () => {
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

        const toggle = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-position-toggle]"
        );

        if (!(toggle instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer position toggle");
        }

        const handle = query("[data-raurus-drawer-handle]");

        expect({
            role: toggle.getAttribute("role"),
            text: toggle.textContent,
            hasSwitch:
                drawer.querySelector("[data-raurus-drawer-switch]") !== null,
            mode: drawer.dataset["raurusMode"],
            handleHidden: handle.hidden,
        }).toStrictEqual({
            role: "menuitem",
            text: "Position: Auto",
            hasSwitch: false,
            mode: "auto",
            handleHidden: true,
        });

        query('[data-raurus-id="top"]').click();
        await flush();

        expect(["top", "right", "bottom", "left"]).toContain(
            drawer.dataset["raurusSide"] ?? ""
        );

        toggle.click();
        await flush();

        expect({
            mode: drawer.dataset["raurusMode"],
            text: toggle.textContent,
            handleHidden: handle.hidden,
            side: drawer.dataset["raurusSide"],
            stored: localStorage.getItem(DRAWER_MODE_STORAGE_KEY),
            menuHidden: query("[data-raurus-drawer-menu]").hasAttribute(
                "hidden"
            ),
        }).toStrictEqual({
            mode: "draggable",
            text: "Position: Draggable",
            handleHidden: false,
            side: "bottom",
            stored: "draggable",
            menuHidden: true,
        });

        query('[data-raurus-id="right"]').click();
        await flush();

        expect(drawer.dataset["raurusSide"]).toBe("left");

        toggle.click();
        await flush();

        expect({
            mode: drawer.dataset["raurusMode"],
            text: toggle.textContent,
            handleHidden: handle.hidden,
            stored: localStorage.getItem(DRAWER_MODE_STORAGE_KEY),
        }).toStrictEqual({
            mode: "auto",
            text: "Position: Auto",
            handleHidden: true,
            stored: "auto",
        });
    });

    it("persists the drawer position mode across edit sessions", async () => {
        localStorage.setItem(DRAWER_MODE_STORAGE_KEY, "current");
        await mountProvider();
        let drawer = query("raurus-drawer");

        let toggle = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-position-toggle]"
        );

        if (!(toggle instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer position toggle");
        }

        expect({
            mode: drawer.dataset["raurusMode"],
            text: toggle.textContent,
        }).toStrictEqual({
            mode: "draggable",
            text: "Position: Draggable",
        });

        toggle.click();
        await flush();

        expect({
            mode: drawer.dataset["raurusMode"],
            stored: localStorage.getItem(DRAWER_MODE_STORAGE_KEY),
        }).toStrictEqual({ mode: "auto", stored: "auto" });

        document.body.innerHTML = "";
        await mountProvider();
        drawer = query("raurus-drawer");
        toggle = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-position-toggle]"
        );

        if (!(toggle instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer position toggle");
        }

        expect({
            mode: drawer.dataset["raurusMode"],
            text: toggle.textContent,
        }).toStrictEqual({
            mode: "auto",
            text: "Position: Auto",
        });

        toggle.click();
        await flush();

        expect({
            mode: drawer.dataset["raurusMode"],
            stored: localStorage.getItem(DRAWER_MODE_STORAGE_KEY),
        }).toStrictEqual({ mode: "draggable", stored: "draggable" });
    });

    it("omits the manual save button because edits autosave", async () => {
        const { hero, provider } = await mountProvider();
        Reflect.set(provider, "onSave", async () => {
            await Promise.resolve();
        });
        await flush();
        const drawer = query("raurus-drawer");

        hero.click();
        await flush();

        const footer = drawer.querySelector("[data-raurus-drawer-footer]");

        expect(footer?.hasAttribute("hidden")).toBeTruthy();
        expect(drawer.querySelector("[data-raurus-submit]")).toBeNull();
    });

    it("publishes from the drawer when a publish handler exists", async () => {
        const { hero, provider } = await mountProvider();
        let publishes = 0;
        let fail = false;
        Reflect.set(provider, "onPublish", async () => {
            await Promise.resolve();
            publishes += 1;

            if (fail) {
                throw new Error("Publish rejected.");
            }
        });
        await flush();
        const drawer = query("raurus-drawer");

        const publish = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-publish]"
        );

        if (!(publish instanceof HTMLButtonElement)) {
            throw new TypeError("Missing publish button");
        }

        expect(
            drawer
                .querySelector("[data-raurus-drawer-footer]")
                ?.hasAttribute("hidden")
        ).toBeTruthy();

        hero.click();
        await flush();

        expect(
            drawer
                .querySelector("[data-raurus-drawer-footer]")
                ?.hasAttribute("hidden")
        ).toBeFalsy();
        expect(publish.textContent).toBe("Publish");

        publish.click();
        await flush();
        await flush();

        expect({
            publishes,
            status: query("[data-raurus-save-status]").textContent,
        }).toStrictEqual({ publishes: 1, status: "Published" });

        fail = true;
        publish.click();
        await flush();
        await flush();

        expect(query("[data-raurus-save-status]").textContent).toBe(
            "Publish rejected."
        );
    });

    it("disables publish and says nothing to publish when the page has no draft changes", async () => {
        const { hero, provider } = await mountProvider();
        let publishes = 0;
        Reflect.set(provider, "onPublish", async () => {
            await Promise.resolve();
            publishes += 1;
        });
        provider.setAttribute("publishable", "false");
        await flush();
        hero.click();
        await flush();

        const drawer = query("raurus-drawer");

        const publish = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-publish]"
        );

        if (!(publish instanceof HTMLButtonElement)) {
            throw new TypeError("Missing publish button");
        }

        expect({
            disabled: publish.disabled,
            title: publish.title,
            label: publish.getAttribute("aria-label"),
            status: query("[data-raurus-save-status]").textContent,
        }).toStrictEqual({
            disabled: true,
            title: "Nothing to publish yet",
            label: "Publish — nothing to publish yet",
            status: "Nothing to publish yet",
        });

        publish.click();
        await flush();

        expect(publishes).toBe(0);

        provider.removeAttribute("publishable");
        await flush();

        expect({
            disabled: publish.disabled,
            title: publish.title,
            label: publish.getAttribute("aria-label"),
        }).toStrictEqual({
            disabled: false,
            title: "Publish draft changes to the live page",
            label: "Publish",
        });
    });

    it("reports a no-op publish result instead of claiming the page was published", async () => {
        const { hero, provider } = await mountProvider();
        Reflect.set(provider, "onPublish", async () => {
            await Promise.resolve();

            return false;
        });
        await flush();
        hero.click();
        await flush();

        const publishElement = query("[data-raurus-publish]");

        if (!(publishElement instanceof HTMLButtonElement)) {
            throw new TypeError("Missing publish button");
        }

        publishElement.click();
        await flush();
        await flush();

        expect(query("[data-raurus-save-status]").textContent).toBe(
            "Nothing to publish yet"
        );
    });

    it("shows an unpublished draft cue on the launcher", async () => {
        const { provider } = await mountProvider("");
        const launcher = query("raurus-launcher");
        provider.setAttribute("can-edit", "true");
        await flush();

        const status = launcher.querySelector<HTMLElement>(
            "[data-raurus-launcher-status]"
        );

        if (!status) {
            throw new TypeError("Missing launcher status");
        }

        expect({
            hidden: status.hidden,
            text: status.textContent,
        }).toStrictEqual({ hidden: true, text: "" });

        provider.setAttribute("has-unpublished-draft", "");
        await flush();

        expect({
            hidden: status.hidden,
            text: status.textContent,
        }).toStrictEqual({
            hidden: false,
            text: "Draft saved — publish to go live",
        });

        provider.removeAttribute("has-unpublished-draft");
        await flush();

        expect(status.hidden).toBeTruthy();
    });

    it("shows the launcher for owners and enters edit mode", async () => {
        const { provider } = await mountProvider("");
        const launcher = query("raurus-launcher");
        const drawer = query("raurus-drawer");

        expect({
            launcherHidden: launcher.hidden,
            drawerHidden: drawer.hidden,
        }).toStrictEqual({ launcherHidden: true, drawerHidden: true });

        provider.setAttribute("can-edit", "true");
        await flush();

        expect(launcher.hidden).toBeFalsy();

        const button = launcher.querySelector<HTMLButtonElement>(
            "[data-raurus-launcher-button]"
        );

        if (!(button instanceof HTMLButtonElement)) {
            throw new TypeError("Missing launcher button");
        }

        button.click();
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
            launcherHidden: launcher.hidden,
            buttonText: button.textContent,
        }).toStrictEqual({
            editMode: true,
            drawerHidden: false,
            launcherHidden: true,
            buttonText: "Edit page",
        });
    });

    it("exits edit mode from the drawer close button and restores the launcher", async () => {
        const { provider } = await mountProvider("");
        const launcher = query("raurus-launcher");
        const drawer = query("raurus-drawer");
        provider.setAttribute("can-edit", "true");
        await flush();
        launcher.querySelector<HTMLButtonElement>("button")?.click();
        await flush();

        const close = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-close]"
        );

        if (!(close instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer close button");
        }

        close.click();
        await flush();
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
            launcherHidden: launcher.hidden,
            closeFirst: close.parentElement?.firstElementChild === close,
        }).toStrictEqual({
            editMode: false,
            drawerHidden: true,
            launcherHidden: false,
            closeFirst: true,
        });
    });

    it("links the drawer to the dashboard in a new tab", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit dashboard-url="/custom/admin">
                <raurus-editable id="hero">
                    <h1>Welcome</h1>
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();
        const hero = query('[data-raurus-id="hero"]');
        hero.click();
        await flush();
        const link = query("[data-raurus-drawer-dashboard]");

        expect({
            href: link.getAttribute("href"),
            rel: link.getAttribute("rel"),
            target: link.getAttribute("target"),
            text: link.textContent,
            logo: link.querySelector("svg") !== null,
            label: link.getAttribute("aria-label"),
        }).toStrictEqual({
            href: "/custom/admin",
            rel: "noopener noreferrer",
            target: "_blank",
            text: "Open dashboard",
            logo: true,
            label: "Go to dashboard (opens in a new tab)",
        });
    });

    it("hides admin controls and uses custom Drawer copy without an Admin surface", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit has-admin-surface="false" drawer-hint="Local browser draft">
                <raurus-editable id="hero">
                    <h1>Welcome</h1>
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();
        const hero = query('[data-raurus-id="hero"]');
        hero.click();
        await flush();
        const link = query("[data-raurus-drawer-dashboard]");
        const form = query("[data-raurus-drawer-logout-form]");
        const hint = query("[data-raurus-drawer-hint]");

        expect({
            dashboardHidden: link.hidden,
            logoutHidden: form.hidden,
            hint: hint.textContent,
        }).toStrictEqual({
            dashboardHidden: true,
            logoutHidden: true,
            hint: "Local browser draft",
        });
    });

    it("groups drawer options in a three-dots menu", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit dashboard-url="/custom/admin">
                <raurus-editable id="hero">
                    <h1>Welcome</h1>
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();
        const drawer = query("raurus-drawer");

        const toggle = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-menu-toggle]"
        );

        const menu = drawer.querySelector<HTMLElement>(
            "[data-raurus-drawer-menu]"
        );

        if (!(toggle instanceof HTMLButtonElement) || !menu) {
            throw new TypeError("Missing drawer menu");
        }

        const menuItems = [
            ...menu.querySelectorAll<HTMLElement>('[role="menuitem"]'),
        ];

        const initial = {
            expanded: toggle.getAttribute("aria-expanded"),
            hidden: menu.hidden,
            icon: toggle.querySelector("svg")?.dataset["raurusIcon"],
            items: menuItems.map((item) => ({
                role: item.getAttribute("role"),
                text: item.textContent,
                icon: item.querySelector("svg")?.dataset["raurusIcon"] ?? null,
            })),
        };

        toggle.click();

        const opened = {
            expanded: toggle.getAttribute("aria-expanded"),
            hidden: menu.hidden,
        };

        document.body.dispatchEvent(
            new PointerEvent("pointerdown", { bubbles: true })
        );

        const closedByOutside = {
            expanded: toggle.getAttribute("aria-expanded"),
            hidden: menu.hidden,
        };

        toggle.click();
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));

        const closedByEscape = {
            expanded: toggle.getAttribute("aria-expanded"),
            hidden: menu.hidden,
        };

        expect({
            initial,
            opened,
            closedByOutside,
            closedByEscape,
        }).toStrictEqual({
            initial: {
                expanded: "false",
                hidden: true,
                icon: "more",
                items: [
                    {
                        role: "menuitem",
                        text: "Open dashboard",
                        icon: null,
                    },
                    {
                        role: "menuitem",
                        text: "Position: Auto",
                        icon: "pin",
                    },
                    {
                        role: "menuitem",
                        text: "Theme: Light",
                        icon: "sun",
                    },
                    {
                        role: "menuitem",
                        text: "Log out",
                        icon: "logout",
                    },
                ],
            },
            opened: { expanded: "true", hidden: false },
            closedByOutside: { expanded: "false", hidden: true },
            closedByEscape: { expanded: "false", hidden: true },
        });
    });

    it("toggles and persists the Raurus theme independently from the app dark class", async () => {
        document.documentElement.classList.add("dark");
        await mountProvider();
        let drawer = query("raurus-drawer");

        let toggle = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-theme-toggle]"
        );

        if (!(toggle instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer theme toggle");
        }

        expect(readThemeButtonState(toggle)).toStrictEqual({
            role: "menuitem",
            text: "Theme: Light",
            icon: "sun",
            label: "Theme mode: Light. Switch to dark theme",
            title: "Switch to dark theme",
            themeAttribute: null,
            appDark: true,
            stored: null,
        });

        toggle.click();
        await flush();

        expect({
            ...readThemeButtonState(toggle),
            menuHidden: query("[data-raurus-drawer-menu]").hasAttribute(
                "hidden"
            ),
            focused:
                document.activeElement ===
                query("[data-raurus-drawer-menu-toggle]"),
        }).toStrictEqual({
            role: "menuitem",
            text: "Theme: Dark",
            icon: "moon",
            label: "Theme mode: Dark. Switch to light theme",
            title: "Switch to light theme",
            themeAttribute: THEME_ENUM.DARK,
            appDark: true,
            stored: THEME_ENUM.DARK,
            menuHidden: true,
            focused: true,
        });

        document.body.innerHTML = "";
        document.documentElement.classList.remove("dark");
        document.documentElement.removeAttribute(THEME_ATTRIBUTE);
        await mountProvider();
        drawer = query("raurus-drawer");
        toggle = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-theme-toggle]"
        );

        if (!(toggle instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer theme toggle");
        }

        expect(readThemeButtonState(toggle)).toStrictEqual({
            role: "menuitem",
            text: "Theme: Dark",
            icon: "moon",
            label: "Theme mode: Dark. Switch to light theme",
            title: "Switch to light theme",
            themeAttribute: THEME_ENUM.DARK,
            appDark: false,
            stored: THEME_ENUM.DARK,
        });

        toggle.click();
        await flush();

        expect(readThemeButtonState(toggle)).toStrictEqual({
            role: "menuitem",
            text: "Theme: Light",
            icon: "sun",
            label: "Theme mode: Light. Switch to dark theme",
            title: "Switch to dark theme",
            themeAttribute: THEME_ENUM.LIGHT,
            appDark: false,
            stored: THEME_ENUM.LIGHT,
        });
    });

    it("logs out from the drawer menu by posting to the admin logout route", async () => {
        document.body.innerHTML = `
            <raurus-provider enable-edit dashboard-url="/custom/admin/">
                <raurus-editable id="hero">
                    <h1>Welcome</h1>
                </raurus-editable>
            </raurus-provider>
        `;
        await customElements.whenDefined("raurus-drawer");
        await flush();
        const hero = query('[data-raurus-id="hero"]');
        hero.click();
        await flush();

        const drawer = query("raurus-drawer");

        const form = drawer.querySelector<HTMLFormElement>(
            "[data-raurus-drawer-logout-form]"
        );

        const button = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-logout]"
        );

        if (
            !(form instanceof HTMLFormElement) ||
            !(button instanceof HTMLButtonElement)
        ) {
            throw new TypeError("Missing drawer logout form");
        }

        const submitted = { count: 0 };
        form.addEventListener("submit", (event) => {
            submitted.count += 1;
            event.preventDefault();
        });

        const initial = {
            action: form.getAttribute("action"),
            method: form.method,
            type: button.type,
            role: button.getAttribute("role"),
            label: button.getAttribute("aria-label"),
            text: button.textContent,
            icon: button.querySelector("svg")?.dataset["raurusIcon"],
        };

        button.click();
        await flush();

        const confirming = {
            label: button.getAttribute("aria-label"),
            text: button.textContent,
            confirming: Object.hasOwn(button.dataset, "raurusLogoutConfirm"),
            submitted: submitted.count,
        };

        button.click();
        await flush();

        expect({
            initial,
            confirming,
            finalSubmitted: submitted.count,
            finalLabel: button.getAttribute("aria-label"),
            finalText: button.textContent,
        }).toStrictEqual({
            initial: {
                action: "/custom/admin/logout",
                method: "post",
                type: "submit",
                role: "menuitem",
                label: "Log out",
                text: "Log out",
                icon: "logout",
            },
            confirming: {
                label: "Confirm log out",
                text: "Confirm ?",
                confirming: true,
                submitted: 0,
            },
            finalSubmitted: 1,
            finalLabel: "Log out",
            finalText: "Log out",
        });
    });

    it("flushes saves when closing the drawer and keeps it open on failure", async () => {
        const { hero, provider } = await mountProvider("");
        provider.api.setEditMode(true);
        await flush();
        const reasons: string[] = [];
        let shouldFail = false;
        Reflect.set(
            provider,
            "onSave",
            async ({ reason }: { reason: string }) => {
                await Promise.resolve();
                reasons.push(reason);

                if (shouldFail) {
                    throw new Error("Save failed.");
                }
            }
        );
        await flush();

        hero.click();
        await flush();
        const drawer = query("raurus-drawer");
        shouldFail = true;

        const close = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-close]"
        );

        if (!(close instanceof HTMLButtonElement)) {
            throw new TypeError("Missing close button");
        }

        close.click();
        await flush();
        await flush();

        expect({
            reasons,
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
            status: query("[data-raurus-save-status]").textContent,
        }).toStrictEqual({
            reasons: ["exit"],
            editMode: true,
            drawerHidden: false,
            status: "Save failed.",
        });

        shouldFail = false;
        close.click();
        await flush();
        await flush();

        expect({
            reasons,
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
        }).toStrictEqual({
            reasons: ["exit", "exit"],
            editMode: false,
            drawerHidden: true,
        });
    });

    it("drags the drawer from its header handle", async () => {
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

        const close = header.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-close]"
        );

        if (!(close instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer close button");
        }

        expect(header.firstElementChild).toBe(close);
        expect(handle.type).toBe("button");
        expect({
            closeIcon: close.querySelector("svg") !== null,
            handleHiddenInAuto: handle.hidden,
            handleIcon: handle.querySelector("svg") !== null,
            hintHidden: drawer
                .querySelector("[data-raurus-drawer-hint]")
                ?.hasAttribute("hidden"),
            headingIcon: drawer.querySelector<SVGElement>(
                "[data-raurus-drawer-icon] svg"
            )?.dataset["raurusIcon"],
            resizeIcon:
                drawer
                    .querySelector("[data-raurus-drawer-resize]")
                    ?.querySelector("svg")?.dataset["raurusIcon"] ?? null,
            publishIcon:
                drawer
                    .querySelector("[data-raurus-publish]")
                    ?.querySelector("svg") !== null,
        }).toStrictEqual({
            closeIcon: true,
            handleHiddenInAuto: true,
            handleIcon: true,
            hintHidden: false,
            headingIcon: "text",
            resizeIcon: "resize",
            publishIcon: true,
        });

        const before = drawer.getBoundingClientRect();
        const expectedLeft = Math.max(12, before.left - 40);
        const expectedTop = Math.max(12, before.top - 40);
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

        const toggle = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-position-toggle]"
        );

        if (!(toggle instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer position toggle");
        }

        expect({
            bottom: drawer.style.bottom,
            dragged: Object.hasOwn(drawer.dataset, "raurusDragged"),
            dragging: Object.hasOwn(drawer.dataset, "raurusDragging"),
            handleHidden: handle.hidden,
            left: drawer.style.left,
            mode: drawer.dataset["raurusMode"],
            right: drawer.style.right,
            storedPosition: readStoredJson(DRAWER_POSITION_STORAGE_KEY),
            top: drawer.style.top,
            translate: drawer.style.translate,
        }).toStrictEqual({
            bottom: "auto",
            dragged: true,
            dragging: false,
            handleHidden: false,
            left: `${expectedLeft}px`,
            mode: "draggable",
            right: "auto",
            storedPosition: { left: expectedLeft, top: expectedTop },
            top: `${expectedTop}px`,
            translate: "none",
        });

        toggle.click();
        await flush();
        toggle.click();
        await flush();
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

        expect({
            dragged: Object.hasOwn(drawer.dataset, "raurusDragged"),
            handleHidden: handle.hidden,
            left: drawer.style.left,
            mode: drawer.dataset["raurusMode"],
            top: drawer.style.top,
        }).toStrictEqual({
            dragged: true,
            handleHidden: false,
            left: "12px",
            mode: "draggable",
            top: "12px",
        });
    });

    it("persists the dragged drawer position across edit sessions", async () => {
        await mountProvider();
        let drawer = query("raurus-drawer");
        const handle = query("[data-raurus-drawer-handle]");
        const before = drawer.getBoundingClientRect();
        const expectedLeft = Math.max(12, before.left - 40);
        const expectedTop = Math.max(12, before.top - 40);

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

        document.body.innerHTML = "";
        await mountProvider();
        drawer = query("raurus-drawer");

        expect({
            dragged: Object.hasOwn(drawer.dataset, "raurusDragged"),
            left: drawer.style.left,
            mode: drawer.dataset["raurusMode"],
            storedPosition: readStoredJson(DRAWER_POSITION_STORAGE_KEY),
            top: drawer.style.top,
        }).toStrictEqual({
            dragged: true,
            left: `${expectedLeft}px`,
            mode: "draggable",
            storedPosition: { left: expectedLeft, top: expectedTop },
            top: `${expectedTop}px`,
        });
    });

    it("resizes the drawer from its bottom-right tip and persists the size", async () => {
        await mountProvider();
        let drawer = query("raurus-drawer");

        let resize = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-resize]"
        );

        if (!(resize instanceof HTMLButtonElement)) {
            throw new TypeError("Missing drawer resize handle");
        }

        const before = drawer.getBoundingClientRect();

        const expectedWidth = Math.min(
            Math.max(320, before.width + 50),
            innerWidth - before.left - 12
        );

        const expectedHeight = Math.min(
            Math.max(220, before.height + 80),
            innerHeight - before.top - 12
        );

        resize.dispatchEvent(
            new PointerEvent("pointerdown", {
                bubbles: true,
                button: 0,
                clientX: 600,
                clientY: 400,
            })
        );
        document.dispatchEvent(
            new PointerEvent("pointermove", {
                bubbles: true,
                clientX: 650,
                clientY: 480,
            })
        );
        document.dispatchEvent(
            new PointerEvent("pointerup", {
                bubbles: true,
                clientX: 650,
                clientY: 480,
            })
        );
        await flush();

        expect({
            dragging: Object.hasOwn(drawer.dataset, "raurusResizing"),
            dragged: Object.hasOwn(drawer.dataset, "raurusDragged"),
            height: drawer.style.height,
            mode: drawer.dataset["raurusMode"],
            storedSize: readStoredJson(DRAWER_SIZE_STORAGE_KEY),
            width: drawer.style.width,
        }).toStrictEqual({
            dragging: false,
            dragged: true,
            height: `${expectedHeight}px`,
            mode: "draggable",
            storedSize: { height: expectedHeight, width: expectedWidth },
            width: `${expectedWidth}px`,
        });

        document.body.innerHTML = "";
        await mountProvider();
        drawer = query("raurus-drawer");
        resize = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-resize]"
        );

        if (!(resize instanceof HTMLButtonElement)) {
            throw new TypeError("Missing restored drawer resize handle");
        }

        expect({
            dragged: Object.hasOwn(drawer.dataset, "raurusDragged"),
            height: drawer.style.height,
            storedSize: readStoredJson(DRAWER_SIZE_STORAGE_KEY),
            width: drawer.style.width,
        }).toStrictEqual({
            dragged: true,
            height: `${expectedHeight}px`,
            storedSize: { height: expectedHeight, width: expectedWidth },
            width: `${expectedWidth}px`,
        });

        resize.dispatchEvent(
            new PointerEvent("pointerdown", {
                bubbles: true,
                button: 0,
                clientX: 600,
                clientY: 400,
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

        expect({
            height: drawer.style.height,
            storedSize: readStoredJson(DRAWER_SIZE_STORAGE_KEY),
            width: drawer.style.width,
        }).toStrictEqual({
            height: "220px",
            storedSize: { height: 220, width: 320 },
            width: "320px",
        });
    });

    it("navigates editable placeholders from the drawer nav", async () => {
        const { provider } = await mountProvider();
        const drawer = query("raurus-drawer");

        const prev = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-prev]"
        );

        const next = drawer.querySelector<HTMLButtonElement>(
            "[data-raurus-drawer-next]"
        );

        if (
            !(prev instanceof HTMLButtonElement) ||
            !(next instanceof HTMLButtonElement)
        ) {
            throw new TypeError("Missing drawer navigation");
        }

        const readNav = () => ({
            position: drawer.querySelector("[data-raurus-drawer-position]")
                ?.textContent,
            selectedId: provider.api.getSelectedId(),
        });

        const initial = {
            prevIcon: prev.querySelector("svg")?.dataset["raurusIcon"],
            nextIcon: next.querySelector("svg")?.dataset["raurusIcon"],
            ...readNav(),
        };

        next.click();
        await flush();
        const first = readNav();
        next.click();
        await flush();
        const second = readNav();
        prev.click();
        await flush();
        prev.click();
        await flush();
        const last = readNav();

        expect({ initial, first, second, last }).toStrictEqual({
            initial: {
                prevIcon: "chevronLeft",
                nextIcon: "chevronRight",
                position: "Select element · 3 total",
                selectedId: null,
            },
            first: { position: "1 of 3", selectedId: "hero" },
            second: { position: "2 of 3", selectedId: "plain" },
            last: { position: "3 of 3", selectedId: "link" },
        });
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

    it("enters edit mode on double-click for owners without selecting or editing", async () => {
        const { hero, link, provider } = await mountProvider("");
        const launcher = query("raurus-launcher");
        const drawer = query("raurus-drawer");
        const modes: unknown[] = [];

        provider.addEventListener("editmodechange", (event) => {
            modes.push(eventValue(event));
        });
        provider.setAttribute("can-edit", "true");
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
            launcherHidden: launcher.hidden,
            highlighted: Object.hasOwn(hero.dataset, "raurusEditMode"),
        }).toStrictEqual({
            editMode: false,
            drawerHidden: true,
            launcherHidden: false,
            highlighted: false,
        });

        const doubleClick = new MouseEvent("dblclick", {
            bubbles: true,
            cancelable: true,
        });

        hero.dispatchEvent(doubleClick);
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            modes,
            drawerHidden: drawer.hidden,
            launcherHidden: launcher.hidden,
            selected: provider.api.getSelectedId(),
            editing: provider.api.getEditingId(),
            heroHighlighted: Object.hasOwn(hero.dataset, "raurusEditMode"),
            linkHighlighted: Object.hasOwn(link.dataset, "raurusEditMode"),
        }).toStrictEqual({
            editMode: true,
            modes: [true],
            drawerHidden: false,
            launcherHidden: true,
            selected: null,
            editing: null,
            heroHighlighted: true,
            linkHighlighted: true,
        });

        provider.removeAttribute("can-edit");
        await flush();

        const replay = new MouseEvent("dblclick", {
            bubbles: true,
            cancelable: true,
        });

        link.dispatchEvent(replay);

        expect({
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
            defaultPrevented: replay.defaultPrevented,
        }).toStrictEqual({
            editMode: false,
            drawerHidden: true,
            defaultPrevented: false,
        });
    });

    it("ignores editable double-clicks when the viewer is not an owner", async () => {
        const { hero, provider } = await mountProvider("");
        const drawer = query("raurus-drawer");

        const doubleClick = new MouseEvent("dblclick", {
            bubbles: true,
            cancelable: true,
        });

        hero.dispatchEvent(doubleClick);
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
            highlighted: Object.hasOwn(hero.dataset, "raurusEditMode"),
        }).toStrictEqual({
            editMode: false,
            drawerHidden: true,
            highlighted: false,
        });
    });

    it("exits edit mode on Escape while keeping owner edit permission", async () => {
        const { hero, provider } = await mountProvider("");
        const launcher = query("raurus-launcher");
        const drawer = query("raurus-drawer");
        const modes: unknown[] = [];

        provider.addEventListener("editmodechange", (event) => {
            modes.push(eventValue(event));
        });
        provider.setAttribute("can-edit", "true");
        await flush();
        launcher
            .querySelector<HTMLButtonElement>("[data-raurus-launcher-button]")
            ?.click();
        await flush();
        hero.click();
        hero.click();
        await flush();

        const escape = new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true,
        });

        document.dispatchEvent(escape);
        await flush();
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            canEdit: provider.api.getCanEdit(),
            drawerHidden: drawer.hidden,
            launcherHidden: launcher.hidden,
            selected: provider.api.getSelectedId(),
            editing: provider.api.getEditingId(),
            contenteditable: hero.getAttribute("contenteditable"),
            modes,
            defaultPrevented: escape.defaultPrevented,
        }).toStrictEqual({
            editMode: false,
            canEdit: true,
            drawerHidden: true,
            launcherHidden: false,
            selected: null,
            editing: null,
            contenteditable: null,
            modes: [true, false],
            defaultPrevented: true,
        });

        launcher
            .querySelector<HTMLButtonElement>("[data-raurus-launcher-button]")
            ?.click();
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
            modes,
        }).toStrictEqual({
            editMode: true,
            drawerHidden: false,
            modes: [true, false, true],
        });
    });

    it("closes the drawer menu before exiting edit mode on Escape", async () => {
        const { provider } = await mountProvider("");
        const launcher = query("raurus-launcher");
        const drawer = query("raurus-drawer");

        provider.setAttribute("can-edit", "true");
        await flush();
        launcher
            .querySelector<HTMLButtonElement>("[data-raurus-launcher-button]")
            ?.click();
        await flush();
        const menu = query("[data-raurus-drawer-menu]");
        query("[data-raurus-drawer-menu-toggle]").click();
        await flush();

        document.dispatchEvent(
            new KeyboardEvent("keydown", {
                key: "Escape",
                bubbles: true,
                cancelable: true,
            })
        );
        await flush();

        expect({
            menuHidden: menu.hidden,
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
        }).toStrictEqual({
            menuHidden: true,
            editMode: true,
            drawerHidden: false,
        });

        document.dispatchEvent(
            new KeyboardEvent("keydown", {
                key: "Escape",
                bubbles: true,
                cancelable: true,
            })
        );
        await flush();
        await flush();

        expect({
            editMode: provider.api.getEditMode(),
            drawerHidden: drawer.hidden,
            launcherHidden: launcher.hidden,
        }).toStrictEqual({
            editMode: false,
            drawerHidden: true,
            launcherHidden: false,
        });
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
