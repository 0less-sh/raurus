import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import type { Data } from "@/placeholders";

import "../index";

interface ProviderApi {
    getById: (id: string) => Data | undefined;
    getEditMode: () => boolean;
    getEditingId: () => string | null;
    getSelectedId: () => string | null;
    setEditMode: (value: boolean) => boolean;
    upsertPlaceholder: (id: string, data: Data) => void;
}

interface ProviderElement extends HTMLElement {
    api: ProviderApi;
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

    it("keeps one tooltip when provider options change", async () => {
        const { provider } = await mountProvider();

        provider.setAttribute("enable-edit", "false");
        await flush();

        expect(document.querySelectorAll("raurus-id-tooltip")).toHaveLength(1);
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
