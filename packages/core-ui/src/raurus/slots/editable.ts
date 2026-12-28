import type { SlotFactory } from "@ui-sdk/core";

import { applyPlaceholderData, readPlaceholderData } from "@/placeholders/data";

import { PLACEHOLDER_CHANGE_REASON_ENUM } from "../constants";
import type { EditableProps, RaurusApi, RaurusState } from "../types";

const clickPoints = new WeakMap<
    HTMLElement,
    { readonly clientX: number; readonly clientY: number }
>();

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const callCaretFromPoint = (
    doc: Document,
    name: "caretRangeFromPoint" | "caretPositionFromPoint",
    x: number,
    y: number
): unknown => {
    const candidate: unknown = Reflect.get(doc, name);

    if (typeof candidate !== "function") {
        return undefined;
    }

    return Reflect.apply(candidate, doc, [x, y]);
};

const rangeFromPoint = (
    el: HTMLElement,
    point: { readonly clientX: number; readonly clientY: number }
): Range | null => {
    const doc = el.ownerDocument;

    const range = callCaretFromPoint(
        doc,
        "caretRangeFromPoint",
        point.clientX,
        point.clientY
    );

    if (
        range instanceof Range &&
        range.startContainer.ownerDocument === doc &&
        el.contains(range.startContainer)
    ) {
        return range;
    }

    const position = callCaretFromPoint(
        doc,
        "caretPositionFromPoint",
        point.clientX,
        point.clientY
    );

    if (!isRecord(position)) {
        return null;
    }

    const { offset, offsetNode } = position;

    if (
        offsetNode instanceof Node &&
        offsetNode.ownerDocument === doc &&
        typeof offset === "number" &&
        el.contains(offsetNode)
    ) {
        const nextRange = doc.createRange();
        nextRange.setStart(offsetNode, offset);
        nextRange.collapse(true);

        return nextRange;
    }

    return null;
};

const focusEditable = (
    el: HTMLElement,
    point?: { readonly clientX: number; readonly clientY: number }
) => {
    el.focus();

    const doc = el.ownerDocument;
    const selection = doc.defaultView?.getSelection() ?? null;

    if (selection === null) {
        return;
    }

    if (point !== undefined) {
        const pointedRange = rangeFromPoint(el, point);

        if (pointedRange !== null) {
            selection.removeAllRanges();
            selection.addRange(pointedRange);

            return;
        }
    }

    const range = doc.createRange();
    range.selectNodeContents(el);
    range.collapse(false);

    selection.removeAllRanges();
    selection.addRange(range);
};

const nextFrame = async (): Promise<void> => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    const view = typeof window === "undefined" ? null : window;

    if (view !== null && typeof view.requestAnimationFrame === "function") {
        view.requestAnimationFrame(() => {
            resolve(undefined);
        });
    } else {
        setTimeout(() => {
            resolve(undefined);
        }, 0);
    }

    await promise;
};

export const createEditableSlot = (slot: SlotFactory<RaurusState, RaurusApi>) =>
    slot<EditableProps>({
        props: { placeholderId: "string", plainText: "boolean" },
        attrs: (state, { key, props }) => {
            const id = props.placeholderId ?? key;
            const selected = state.editMode && state.selected[0] === id;
            const editing = state.editMode && state.editing === id;
            let contenteditable: string | undefined;

            if (editing) {
                contenteditable =
                    props.plainText === true ? "plaintext-only" : "true";
            }

            return {
                "data-raurus-id": id,
                "data-raurus-edit-mode": state.editMode ? "" : undefined,
                "data-raurus-selected": selected ? "" : undefined,
                "data-raurus-editing": editing ? "" : undefined,
                contenteditable,
            };
        },
        on: {
            click: (event, { api, el, key, props }) => {
                const id = props.placeholderId ?? key;

                if (el) {
                    const startsEditing =
                        api.getEditMode() &&
                        api.getSelectedId() === id &&
                        api.getEditingId() !== id;

                    if (startsEditing && event instanceof MouseEvent) {
                        clickPoints.set(el, {
                            clientX: event.clientX,
                            clientY: event.clientY,
                        });
                    } else {
                        clickPoints.delete(el);
                    }
                }

                api.handleClick(id, event, el);
            },
            focusout: (event, { api, el, key, props }) => {
                const next = event.relatedTarget;

                if (el && next instanceof Node && el.contains(next)) {
                    return;
                }

                api.handleFocusOut(props.placeholderId ?? key, event);
            },
            mouseenter: (_event, { api, key, props }) => {
                api.handleMouseEnter(props.placeholderId ?? key);
            },
            mouseleave: (_event, { api, key, props }) => {
                api.handleMouseLeave(props.placeholderId ?? key);
            },
        },
        bind: (el, part) => {
            const id = part.props.placeholderId ?? part.key;
            const existing = part.api.getById(id);

            if (existing) {
                applyPlaceholderData(el, existing);
            } else {
                part.api.upsertPlaceholder(
                    id,
                    readPlaceholderData(el, id),
                    PLACEHOLDER_CHANGE_REASON_ENUM.CAPTURE
                );
            }

            const handleInput = (event: Event) => {
                part.api.upsertPlaceholder(
                    id,
                    readPlaceholderData(el, id),
                    PLACEHOLDER_CHANGE_REASON_ENUM.EDITABLE,
                    event
                );
            };

            el.addEventListener("input", handleInput);

            let wasEditing = false;
            let focusToken = 0;

            const focusWhenReady = async (
                token: number,
                attempts = 0
            ): Promise<void> => {
                const current = part.store.get();

                if (
                    token !== focusToken ||
                    !current.editMode ||
                    current.editing !== id ||
                    !el.isConnected
                ) {
                    return;
                }

                // The contenteditable attribute can land after the click microtask;
                // wait for it so focus succeeds and the clicked caret range applies.
                if (el.getAttribute("contenteditable") === null) {
                    if (attempts < 20) {
                        await nextFrame();
                        await focusWhenReady(token, attempts + 1);
                    }

                    return;
                }

                const point = clickPoints.get(el);
                clickPoints.delete(el);
                focusEditable(el, point);
            };

            const sync = () => {
                const state = part.store.get();
                const editing = state.editMode && state.editing === id;

                if (editing && !wasEditing) {
                    focusToken += 1;
                    const token = focusToken;
                    queueMicrotask(() => {
                        void focusWhenReady(token);
                    });
                } else if (!editing) {
                    focusToken += 1;
                }

                wasEditing = editing;
            };

            const unsubscribe = part.store.subscribe(sync);
            sync();

            return () => {
                el.removeEventListener("input", handleInput);
                unsubscribe();
            };
        },
    });
