import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { RaurusEditable, RaurusProvider, useRaurus } from "../index";
import type { RaurusContextValue } from "../index";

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
});
