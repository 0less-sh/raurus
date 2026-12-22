import type { SlotFactory } from "@ui-sdk/core";

import type { Data } from "@/placeholders";

import type { RaurusApi, RaurusState, SaveStatus } from "../types";

type DrawerSide = "top" | "right" | "bottom" | "left";
type DrawerEdge = "top" | "right" | "bottom" | "left";
type DrawerMode = "bottom" | "current";
type FormatTag = "strong" | "em" | "u";
type TextData = Extract<Data, { type: "text" }>;
type LinkData = Extract<Data, { type: "link" }>;
type ImageData = Extract<Data, { type: "image" }>;

const DRAWER_MARGIN = 12;
const DRAWER_MODE_STORAGE_KEY = "raurus.drawer.mode";

const readStoredDrawerMode = (view: Window | null): DrawerMode => {
    if (view === null) {
        return "bottom";
    }
    try {
        const stored = view.localStorage.getItem(DRAWER_MODE_STORAGE_KEY);
        return stored === "current" ? "current" : "bottom";
    } catch {
        return "bottom";
    }
};

const writeStoredDrawerMode = (view: Window | null, mode: DrawerMode) => {
    if (view === null) {
        return;
    }
    try {
        view.localStorage.setItem(DRAWER_MODE_STORAGE_KEY, mode);
    } catch {
        // Storage can be unavailable in private or restricted contexts.
    }
};

const createLogo = (doc: Document): SVGSVGElement => {
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 56 56");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    const background = doc.createElementNS(
        "http://www.w3.org/2000/svg",
        "rect"
    );
    background.setAttribute("width", "56");
    background.setAttribute("height", "56");
    background.setAttribute("rx", "20");
    background.setAttribute("fill", "#2563eb");

    const mark = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    mark.setAttribute(
        "d",
        "M22 12h12c12.15 0 22 9.85 22 22s-9.85 22-22 22H22V12Zm12 32c5.52 0 10-4.48 10-10s-4.48-10-10-10h-2v20h2Z"
    );
    mark.setAttribute("fill", "#f8fafc");

    svg.append(background, mark);
    return svg;
};

const clamp = (value: number, min: number, max: number): number =>
    Math.min(Math.max(value, min), max);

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

            const close = doc.createElement("button");
            close.type = "button";
            close.dataset["raurusDrawerClose"] = "";
            close.textContent = "X";
            close.setAttribute("aria-label", "Exit edit mode");
            close.title = "Exit edit mode";

            const heading = doc.createElement("div");
            heading.dataset["raurusDrawerHeading"] = "";

            const actions = doc.createElement("div");
            actions.dataset["raurusDrawerActions"] = "";
            const stickToggle = doc.createElement("button");
            stickToggle.type = "button";
            stickToggle.dataset["raurusDrawerStickToggle"] = "";
            stickToggle.setAttribute("role", "switch");
            stickToggle.setAttribute("aria-checked", "true");
            stickToggle.setAttribute("aria-label", "Stick drawer to bottom");

            const dashboardLink = doc.createElement("a");
            dashboardLink.dataset["raurusDrawerDashboard"] = "";
            dashboardLink.target = "_blank";
            dashboardLink.rel = "noopener noreferrer";
            dashboardLink.title = "Dashboard (opens in a new tab)";
            dashboardLink.setAttribute(
                "aria-label",
                "Go to dashboard (opens in a new tab)"
            );
            dashboardLink.append(createLogo(doc));

            const handle = doc.createElement("button");
            handle.type = "button";
            handle.dataset["raurusDrawerHandle"] = "";
            handle.setAttribute("aria-label", "Move editor");
            handle.title = "Drag to move";

            const grip = doc.createElementNS(
                "http://www.w3.org/2000/svg",
                "svg"
            );
            grip.setAttribute("viewBox", "0 0 12 16");
            grip.setAttribute("aria-hidden", "true");
            grip.setAttribute("width", "8");
            grip.setAttribute("height", "11");
            for (const cy of [3, 8, 13]) {
                for (const cx of [3, 9]) {
                    const dot = doc.createElementNS(
                        "http://www.w3.org/2000/svg",
                        "circle"
                    );
                    dot.setAttribute("cx", String(cx));
                    dot.setAttribute("cy", String(cy));
                    dot.setAttribute("r", "1.25");
                    dot.setAttribute("fill", "currentColor");
                    grip.append(dot);
                }
            }
            handle.append(grip);

            const title = doc.createElement("span");
            title.dataset["raurusDrawerTitle"] = "";

            const typeLabel = doc.createElement("span");
            typeLabel.dataset["raurusDrawerType"] = "";
            heading.append(title, typeLabel);
            actions.append(stickToggle, dashboardLink, handle);
            header.append(close, heading, actions);

            const body = doc.createElement("div");
            body.dataset["raurusDrawerBody"] = "";

            const footer = doc.createElement("footer");
            footer.dataset["raurusDrawerFooter"] = "";
            footer.hidden = true;
            const status = doc.createElement("span");
            status.dataset["raurusSaveStatus"] = "idle";
            status.setAttribute("role", "status");
            status.setAttribute("aria-live", "polite");
            status.hidden = true;
            const submit = doc.createElement("button");
            submit.type = "button";
            submit.dataset["raurusSubmit"] = "";
            submit.textContent = "Save changes";
            const publish = doc.createElement("button");
            publish.type = "button";
            publish.dataset["raurusPublish"] = "";
            publish.textContent = "Publish";
            footer.append(status, submit, publish);

            el.replaceChildren(header, body, footer);

            let cancelDrag: (() => void) | null = null;
            let mode: DrawerMode = readStoredDrawerMode(view);

            const applyMode = (next: DrawerMode) => {
                mode = next;
                writeStoredDrawerMode(view, mode);
                el.dataset["raurusMode"] = mode;
                const sticks = mode === "bottom";
                stickToggle.setAttribute("aria-checked", String(sticks));
                stickToggle.title = sticks
                    ? "Stick to bottom: on. Click to use current mode."
                    : "Stick to bottom: off. Click to stick to bottom.";
                if (!sticks) {
                    return;
                }

                cancelDrag?.();
                delete el.dataset["raurusDragged"];
                delete el.dataset["raurusDragging"];
                delete el.dataset["raurusSide"];
                el.style.removeProperty("left");
                el.style.removeProperty("top");
                el.style.removeProperty("right");
                el.style.removeProperty("bottom");
                el.style.removeProperty("translate");
                el.style.removeProperty("transform");
            };

            applyMode(mode);

            const clampDragged = () => {
                if (
                    view === null ||
                    !Object.hasOwn(el.dataset, "raurusDragged")
                ) {
                    return;
                }

                const rect = el.getBoundingClientRect();
                const maxLeft = Math.max(
                    DRAWER_MARGIN,
                    view.innerWidth - rect.width - DRAWER_MARGIN
                );
                const maxTop = Math.max(
                    DRAWER_MARGIN,
                    view.innerHeight - rect.height - DRAWER_MARGIN
                );

                el.style.left = `${clamp(rect.left, DRAWER_MARGIN, maxLeft)}px`;
                el.style.top = `${clamp(rect.top, DRAWER_MARGIN, maxTop)}px`;
            };

            const onHandlePointerDown = (event: PointerEvent) => {
                if (view === null || event.button !== 0) {
                    return;
                }

                event.preventDefault();
                cancelDrag?.();
                if (mode === "bottom") {
                    applyMode("current");
                }

                const rect = el.getBoundingClientRect();
                const originLeft = rect.left;
                const originTop = rect.top;
                const startX = event.clientX;
                const startY = event.clientY;
                const maxLeft = Math.max(
                    DRAWER_MARGIN,
                    view.innerWidth - rect.width - DRAWER_MARGIN
                );
                const maxTop = Math.max(
                    DRAWER_MARGIN,
                    view.innerHeight - rect.height - DRAWER_MARGIN
                );

                const moveTo = (left: number, top: number) => {
                    el.dataset["raurusDragged"] = "";
                    el.style.left = `${left}px`;
                    el.style.top = `${top}px`;
                    el.style.right = "auto";
                    el.style.bottom = "auto";
                    el.style.translate = "none";
                    el.style.transform = "none";
                };

                moveTo(originLeft, originTop);
                el.dataset["raurusDragging"] = "";

                try {
                    handle.setPointerCapture(event.pointerId);
                } catch {
                    // Synthetic pointer events have no active pointer to capture.
                }

                const onMove = (moveEvent: PointerEvent) => {
                    moveTo(
                        clamp(
                            originLeft + (moveEvent.clientX - startX),
                            DRAWER_MARGIN,
                            maxLeft
                        ),
                        clamp(
                            originTop + (moveEvent.clientY - startY),
                            DRAWER_MARGIN,
                            maxTop
                        )
                    );
                };

                const endDrag = () => {
                    delete el.dataset["raurusDragging"];
                    doc.removeEventListener("pointermove", onMove);
                    doc.removeEventListener("pointerup", onEnd);
                    doc.removeEventListener("pointercancel", onEnd);
                    cancelDrag = null;
                };

                const onEnd = (endEvent: PointerEvent) => {
                    endDrag();
                    if (handle.hasPointerCapture(endEvent.pointerId)) {
                        handle.releasePointerCapture(endEvent.pointerId);
                    }
                };

                cancelDrag = endDrag;
                doc.addEventListener("pointermove", onMove);
                doc.addEventListener("pointerup", onEnd);
                doc.addEventListener("pointercancel", onEnd);
            };

            handle.addEventListener("pointerdown", onHandlePointerDown);

            let localStatus: SaveStatus = "idle";
            let localMessage: string | null = null;
            let localResetTimer: ReturnType<typeof setTimeout> | undefined;
            let saving = false;

            const applyStatus = () => {
                const state = part.store.get();
                const kind =
                    localStatus === "idle" ? state.saveStatus : localStatus;
                let text = "";
                if (kind === "saving") {
                    text = "Saving…";
                } else if (kind === "saved") {
                    text = "Saved";
                } else if (kind === "published") {
                    text = "Published";
                } else if (kind === "error") {
                    text = localMessage ?? "Save failed. Try again.";
                }
                status.textContent = text;
                status.dataset["raurusSaveStatus"] = kind;
                status.hidden = text.length === 0;
                if (kind === "error") {
                    status.title = text;
                } else {
                    status.removeAttribute("title");
                }
                submit.hidden = !part.api.canSave();
                submit.disabled = saving;
                publish.hidden = !part.api.canPublish();
                publish.disabled = saving;
                footer.hidden =
                    form === null ||
                    (submit.hidden && publish.hidden && status.hidden);
            };

            const setLocalStatus = (
                kind: SaveStatus,
                message?: string
            ): void => {
                if (localResetTimer !== undefined) {
                    clearTimeout(localResetTimer);
                    localResetTimer = undefined;
                }
                localStatus = kind;
                localMessage =
                    kind === "error"
                        ? (message ?? "Save failed. Try again.")
                        : null;
                applyStatus();
                if (kind === "saved" || kind === "published") {
                    localResetTimer = setTimeout(() => {
                        localResetTimer = undefined;
                        localStatus = "idle";
                        localMessage = null;
                        applyStatus();
                    }, 1500);
                }
            };

            const flushSave = async (
                reason: "button" | "exit"
            ): Promise<boolean> => {
                if (saving) {
                    return false;
                }
                saving = true;
                setLocalStatus("saving");
                try {
                    await part.api.requestSave(reason);
                    saving = false;
                    setLocalStatus("saved");
                    return true;
                } catch (error: unknown) {
                    saving = false;
                    setLocalStatus(
                        "error",
                        error instanceof Error && error.message.length > 0
                            ? error.message
                            : undefined
                    );
                    return false;
                }
            };

            submit.addEventListener("click", () => {
                void flushSave("button");
            });

            publish.addEventListener("click", () => {
                if (saving) {
                    return;
                }
                saving = true;
                setLocalStatus("saving");
                void (async () => {
                    try {
                        await part.api.requestPublish();
                        saving = false;
                        setLocalStatus("published");
                    } catch (error: unknown) {
                        saving = false;
                        setLocalStatus(
                            "error",
                            error instanceof Error && error.message.length > 0
                                ? error.message
                                : "Publish failed. Try again."
                        );
                    }
                })();
            });

            close.addEventListener("click", (event) => {
                if (saving) {
                    return;
                }
                saving = true;
                setLocalStatus("saving");
                void (async () => {
                    try {
                        const exited = await part.api.exitEditMode(event);
                        saving = false;
                        setLocalStatus(exited ? "saved" : "idle");
                    } catch (error: unknown) {
                        saving = false;
                        setLocalStatus(
                            "error",
                            error instanceof Error && error.message.length > 0
                                ? error.message
                                : undefined
                        );
                    }
                })();
            });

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
                    setLocalStatus("saving");
                    try {
                        const url = await part.api.resolveImage(file);
                        if (part.store.get().selected[0] !== formId) {
                            setLocalStatus("idle");
                            return;
                        }
                        if (url.length === 0) {
                            throw new Error("Image upload returned no URL.");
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
                        setLocalStatus("idle");
                    } catch (error: unknown) {
                        setLocalStatus(
                            "error",
                            error instanceof Error && error.message.length > 0
                                ? error.message
                                : "Image upload failed. Try again."
                        );
                    }
                };

                fileInput.addEventListener("change", () => {
                    const file = fileInput.files?.[0];
                    if (file !== undefined) {
                        void importFile(file);
                    }
                });

                const removeImage = doc.createElement("button");
                removeImage.type = "button";
                removeImage.dataset["raurusImageRemove"] = "";
                removeImage.textContent = "Remove image";
                removeImage.hidden = true;
                removeImage.addEventListener("click", () => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    part.api.upsertPlaceholder(
                        formId,
                        {
                            placeholder_id: formId,
                            type: "image",
                            url: "",
                        },
                        "drawer"
                    );
                    fileInput.value = "";
                });

                root.append(
                    createField(doc, "Import image", fileInput),
                    preview,
                    empty,
                    removeImage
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
                    removeImage.hidden = !hasImage;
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
                applyStatus();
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
                form.sync(data);
                applyStatus();
            };

            const updateSide = (id: string | null) => {
                if (view === null) {
                    return;
                }

                if (mode === "bottom") {
                    delete el.dataset["raurusSide"];
                    return;
                }

                if (Object.hasOwn(el.dataset, "raurusDragged")) {
                    clampDragged();
                    return;
                }

                const target = id === null ? undefined : part.api.elementOf(id);
                const side = drawerSide(target, view);

                if (el.dataset["raurusSide"] !== side) {
                    el.dataset["raurusSide"] = side;
                }
            };

            const sync = () => {
                const state = part.store.get();
                if (!state.editMode) {
                    if (localStatus !== "idle") {
                        if (localResetTimer !== undefined) {
                            clearTimeout(localResetTimer);
                            localResetTimer = undefined;
                        }
                        localStatus = "idle";
                        localMessage = null;
                    }
                    return;
                }

                if (localStatus === "error" && state.saveStatus === "saving") {
                    localStatus = "idle";
                    localMessage = null;
                }
                const href = part.api.getDashboardUrl();
                if (dashboardLink.getAttribute("href") !== href) {
                    dashboardLink.setAttribute("href", href);
                }
                const id = state.selected[0] ?? null;
                const data = id === null ? undefined : part.api.getById(id);
                render(id, data);
                updateSide(id);
                applyStatus();
            };

            stickToggle.addEventListener("click", () => {
                applyMode(mode === "bottom" ? "current" : "bottom");
                sync();
            });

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
                cancelDrag?.();
                if (localResetTimer !== undefined) {
                    clearTimeout(localResetTimer);
                    localResetTimer = undefined;
                }
                unsubscribeStore();
                unsubscribePlaceholders();

                if (view) {
                    view.removeEventListener("resize", onViewportChange);
                    view.removeEventListener("scroll", onViewportChange, true);
                }
            };
        },
    });
