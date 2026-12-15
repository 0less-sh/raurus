import type { SlotFactory } from "@ui-sdk/core";

import type { Data } from "@/placeholders";

import type { RaurusApi, RaurusState } from "../types";

type DrawerSide = "top" | "right" | "bottom" | "left";
type DrawerEdge = "top" | "right" | "bottom" | "left";
type FormatTag = "strong" | "em" | "u";
type TextData = Extract<Data, { type: "text" }>;
type LinkData = Extract<Data, { type: "link" }>;
type ImageData = Extract<Data, { type: "image" }>;

interface FormController {
    root: HTMLElement;
    sync: (data: Data) => void;
}

const drawerSide = (
    target: HTMLElement | undefined,
    view: Window | null
): DrawerSide => {
    if (target === undefined || view === null) {
        return "bottom";
    }

    const rect = target.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const candidates: readonly (readonly [DrawerEdge, number])[] = [
        ["top", centerY],
        ["right", view.innerWidth - centerX],
        ["bottom", view.innerHeight - centerY],
        ["left", centerX],
    ];

    let nearest: DrawerEdge = "top";
    let distance = Number.POSITIVE_INFINITY;

    for (const [edge, currentDistance] of candidates) {
        if (currentDistance < distance) {
            distance = currentDistance;
            nearest = edge;
        }
    }

    if (nearest === "top") {
        return "bottom";
    }
    if (nearest === "bottom") {
        return "top";
    }
    if (nearest === "left") {
        return "right";
    }

    return "left";
};

const createField = (
    doc: Document,
    labelText: string,
    control: HTMLElement
): HTMLLabelElement => {
    const field = doc.createElement("label");
    field.dataset["raurusField"] = "";

    const label = doc.createElement("span");
    label.textContent = labelText;
    field.append(label, control);

    return field;
};

export const createDrawerSlot = (slot: SlotFactory<RaurusState, RaurusApi>) =>
    slot({
        present: (state) => state.editMode,
        attrs: () => ({
            "aria-label": "Raurus editor",
            "data-raurus-drawer": "",
        }),
        bind: (el, part) => {
            const doc = el.ownerDocument;
            const view = doc.defaultView;

            const header = doc.createElement("header");
            header.dataset["raurusDrawerHeader"] = "";
            const title = doc.createElement("span");
            title.dataset["raurusDrawerTitle"] = "";
            const typeLabel = doc.createElement("span");
            typeLabel.dataset["raurusDrawerType"] = "";
            header.append(title, typeLabel);

            const body = doc.createElement("div");
            body.dataset["raurusDrawerBody"] = "";

            const footer = doc.createElement("footer");
            footer.dataset["raurusDrawerFooter"] = "";
            footer.hidden = true;
            const submit = doc.createElement("button");
            submit.type = "button";
            submit.dataset["raurusSubmit"] = "";
            submit.textContent = "Save changes";
            footer.append(submit);

            el.replaceChildren(header, body, footer);

            const setHeader = (titleText: string, typeText: string) => {
                title.textContent = titleText;
                typeLabel.textContent = typeText;
                typeLabel.hidden = typeText.length === 0;
            };

            const buildTextForm = (
                formId: string,
                initial: TextData
            ): FormController => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = "text";

                const toolbar = doc.createElement("div");
                toolbar.dataset["raurusToolbar"] = "";

                const editor = doc.createElement("div");
                editor.dataset["raurusRichText"] = "";
                editor.setAttribute("contenteditable", "true");
                editor.setAttribute("role", "textbox");
                editor.setAttribute("aria-multiline", "true");
                editor.setAttribute("aria-label", "Text content");
                editor.innerHTML = initial.content;

                const commit = () => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    part.api.upsertPlaceholder(
                        formId,
                        {
                            placeholder_id: formId,
                            type: "text",
                            content: editor.innerHTML,
                        },
                        "drawer"
                    );
                };

                editor.addEventListener("input", commit);

                const applyFormat = (tag: FormatTag) => {
                    const selection = view?.getSelection();
                    if (
                        selection === null ||
                        selection === undefined ||
                        selection.rangeCount === 0 ||
                        selection.isCollapsed
                    ) {
                        return;
                    }

                    const range = selection.getRangeAt(0);
                    if (!editor.contains(range.commonAncestorContainer)) {
                        return;
                    }

                    const wrapper = doc.createElement(tag);
                    wrapper.append(range.extractContents());
                    range.insertNode(wrapper);

                    const nextRange = doc.createRange();
                    nextRange.selectNodeContents(wrapper);
                    selection.removeAllRanges();
                    selection.addRange(nextRange);
                    commit();
                };

                const commands: readonly (readonly [
                    FormatTag,
                    string,
                    string,
                ])[] = [
                    ["strong", "B", "Bold"],
                    ["em", "I", "Italic"],
                    ["u", "U", "Underline"],
                ];

                for (const [tag, glyph, label] of commands) {
                    const button = doc.createElement("button");
                    button.type = "button";
                    button.textContent = glyph;
                    button.title = label;
                    button.setAttribute("aria-label", label);
                    button.addEventListener("mousedown", (event) => {
                        event.preventDefault();
                    });
                    button.addEventListener("click", () => {
                        applyFormat(tag);
                    });
                    toolbar.append(button);
                }

                root.append(toolbar, editor);

                return {
                    root,
                    sync: (data) => {
                        if (data.type !== "text") {
                            return;
                        }

                        if (editor.innerHTML !== data.content) {
                            editor.innerHTML = data.content;
                        }
                    },
                };
            };

            const buildLinkForm = (
                formId: string,
                initial: LinkData
            ): FormController => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = "link";

                const textInput = doc.createElement("input");
                textInput.type = "text";
                textInput.value = initial.text;

                const linkInput = doc.createElement("input");
                linkInput.type = "text";
                linkInput.inputMode = "url";
                linkInput.value = initial.link;

                const commit = () => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    part.api.upsertPlaceholder(
                        formId,
                        {
                            placeholder_id: formId,
                            type: "link",
                            text: textInput.value,
                            link: linkInput.value,
                        },
                        "drawer"
                    );
                };

                textInput.addEventListener("input", commit);
                linkInput.addEventListener("input", commit);

                root.append(
                    createField(doc, "Text", textInput),
                    createField(doc, "Link", linkInput)
                );

                return {
                    root,
                    sync: (data) => {
                        if (data.type !== "link") {
                            return;
                        }

                        if (textInput.value !== data.text) {
                            textInput.value = data.text;
                        }
                        if (linkInput.value !== data.link) {
                            linkInput.value = data.link;
                        }
                    },
                };
            };

            const buildImageForm = (
                formId: string,
                initial: ImageData
            ): FormController => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = "image";

                const preview = doc.createElement("img");
                preview.dataset["raurusImagePreview"] = "";
                preview.alt = "Image preview";
                preview.hidden = true;

                const empty = doc.createElement("p");
                empty.dataset["raurusImageEmpty"] = "";
                empty.textContent = "No image selected.";

                const fileInput = doc.createElement("input");
                fileInput.type = "file";
                fileInput.accept = "image/*";
                const importFile = async (file: File) => {
                    const url = await part.api
                        .resolveImage(file)
                        .catch(() => null);
                    if (
                        url === null ||
                        part.store.get().selected[0] !== formId
                    ) {
                        return;
                    }

                    part.api.upsertPlaceholder(
                        formId,
                        {
                            placeholder_id: formId,
                            type: "image",
                            url,
                        },
                        "drawer"
                    );
                };

                fileInput.addEventListener("change", () => {
                    const file = fileInput.files?.[0];
                    if (file !== undefined) {
                        void importFile(file);
                    }
                });

                root.append(
                    createField(doc, "Import image", fileInput),
                    preview,
                    empty
                );

                const sync = (data: Data) => {
                    if (data.type !== "image") {
                        return;
                    }

                    const hasImage = data.url.length > 0;
                    if (hasImage) {
                        if (preview.getAttribute("src") !== data.url) {
                            preview.setAttribute("src", data.url);
                        }
                    } else {
                        preview.removeAttribute("src");
                    }

                    preview.hidden = !hasImage;
                    empty.hidden = hasImage;
                };

                sync(initial);
                return { root, sync };
            };

            let renderedId: string | null | undefined;
            let renderedType: Data["type"] | null | undefined;
            let form: FormController | null = null;

            const render = (id: string | null, data: Data | undefined) => {
                const nextType = data?.type ?? null;

                if (id === renderedId && nextType === renderedType) {
                    if (id !== null && data !== undefined && form !== null) {
                        form.sync(data);
                    }
                    return;
                }

                renderedId = id;
                renderedType = nextType;
                form = null;
                footer.hidden = true;
                body.replaceChildren();

                if (id === null) {
                    setHeader("Select an editable element", "");
                    const empty = doc.createElement("p");
                    empty.dataset["raurusDrawerEmpty"] = "";
                    empty.textContent =
                        "Select an editable element to edit its content.";
                    body.append(empty);
                    return;
                }

                if (data === undefined) {
                    setHeader(id, "unavailable");
                    const empty = doc.createElement("p");
                    empty.dataset["raurusDrawerEmpty"] = "";
                    empty.textContent = "This placeholder has no data yet.";
                    body.append(empty);
                    return;
                }

                setHeader(id, data.type);

                if (data.type === "text") {
                    form = buildTextForm(id, data);
                } else if (data.type === "link") {
                    form = buildLinkForm(id, data);
                } else {
                    form = buildImageForm(id, data);
                }

                body.append(form.root);
                footer.hidden = false;
                form.sync(data);
            };

            const updateSide = (id: string | null) => {
                const target = id === null ? undefined : part.api.elementOf(id);
                const side = drawerSide(target, view);

                if (el.dataset["raurusSide"] !== side) {
                    el.dataset["raurusSide"] = side;
                }
            };

            const sync = () => {
                const state = part.store.get();
                if (!state.editMode) {
                    return;
                }

                const id = state.selected[0] ?? null;
                const data = id === null ? undefined : part.api.getById(id);
                render(id, data);
                updateSide(id);
            };

            const onViewportChange = () => {
                const state = part.store.get();
                if (!state.editMode) {
                    return;
                }

                updateSide(state.selected[0] ?? null);
            };

            const unsubscribeStore = part.store.subscribe(sync);
            const unsubscribePlaceholders = part.api.subscribePlaceholders(
                (id) => {
                    if ((part.store.get().selected[0] ?? null) === id) {
                        sync();
                    }
                }
            );

            if (view) {
                view.addEventListener("resize", onViewportChange);
                view.addEventListener("scroll", onViewportChange, true);
            }

            sync();

            return () => {
                unsubscribeStore();
                unsubscribePlaceholders();

                if (view) {
                    view.removeEventListener("resize", onViewportChange);
                    view.removeEventListener("scroll", onViewportChange, true);
                }
            };
        },
    });
