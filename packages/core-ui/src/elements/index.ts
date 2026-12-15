import { createParts } from "@ui-sdk/web";

import { raurus } from "../raurus";

const editableTarget = (el: HTMLElement): HTMLElement => {
    const child = el.firstElementChild;
    return child instanceof HTMLElement ? child : el;
};

const ensureTooltip = (el: HTMLElement) => {
    const hasTooltip = [...el.children].some(
        (child) => child.localName === "raurus-id-tooltip"
    );
    if (hasTooltip) {
        return;
    }

    el.append(el.ownerDocument.createElement("raurus-id-tooltip"));
};

export const {
    Root: RaurusProviderElement,
    Editable: RaurusEditableElement,
    IdTooltip: RaurusIdTooltipElement,
} = createParts(raurus, {
    root: {
        tag: "raurus-provider",
        display: "contents",
        render: ensureTooltip,
        api: [
            "getEditMode",
            "setEditMode",
            "getSelectedId",
            "select",
            "deselect",
            "getEditingId",
            "startEditing",
            "stopEditing",
            "getById",
            "upsertPlaceholder",
            "registerPlaceholder",
        ],
        state: {
            editMode: {
                get: (api) => api.getEditMode(),
                set: (api, value) => {
                    api.setEditMode(Boolean(value));
                },
            },
            selectedId: {
                get: (api) => api.getSelectedId(),
                set: (api, value) => {
                    if (value === null || value === undefined) {
                        api.deselect();
                        return;
                    }
                    api.select(String(value));
                },
            },
            editingId: {
                get: (api) => api.getEditingId(),
                set: (api, value) => {
                    if (value === null || value === undefined) {
                        api.stopEditing();
                        return;
                    }
                    api.startEditing(String(value));
                },
            },
        },
    },
    editable: {
        tag: "raurus-editable",
        display: "contents",
        target: editableTarget,
        context: (el) => ({
            placeholderId: el.getAttribute("id") ?? undefined,
        }),
    },
    "id-tooltip": {
        tag: "raurus-id-tooltip",
    },
});
