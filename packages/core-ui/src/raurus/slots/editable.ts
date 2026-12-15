import type { SlotFactory } from "@ui-sdk/core";

import { applyPlaceholderData, readPlaceholderData } from "@/placeholders/data";

import type { EditableProps, RaurusApi, RaurusState } from "../types";

const focusEditable = (el: HTMLElement) => {
    el.focus();

    const selection = window.getSelection();
    if (!selection) {
        return;
    }

    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);

    selection.removeAllRanges();
    selection.addRange(range);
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
                api.handleClick(props.placeholderId ?? key, event, el);
            },
            input: (event, { api, el, key, props }) => {
                if (!el) {
                    return;
                }

                const id = props.placeholderId ?? key;
                api.upsertPlaceholder(
                    id,
                    readPlaceholderData(el, id),
                    "editable",
                    event
                );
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
                    "editable"
                );
            }

            let wasEditing = false;

            const sync = () => {
                const state = part.store.get();
                const editing = state.editMode && state.editing === id;

                if (editing && !wasEditing) {
                    queueMicrotask(() => {
                        const current = part.store.get();
                        if (
                            current.editMode &&
                            current.editing === id &&
                            el.isConnected
                        ) {
                            focusEditable(el);
                        }
                    });
                }

                wasEditing = editing;
            };

            const unsubscribe = part.store.subscribe(sync);
            sync();

            return () => {
                unsubscribe();
            };
        },
    });
