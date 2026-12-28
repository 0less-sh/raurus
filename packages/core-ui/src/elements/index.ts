import { createParts } from "@ui-sdk/web";

import { raurus } from "@/raurus";

const editableTarget = (el: HTMLElement): HTMLElement => {
    const child = el.firstElementChild;

    return child instanceof HTMLElement ? child : el;
};

const ensureOverlay = (el: HTMLElement, tag: string) => {
    const hasOverlay = [...el.children].some(
        (child) => child.localName === tag
    );

    if (hasOverlay) {
        return;
    }

    el.append(el.ownerDocument.createElement(tag));
};

const ensureOverlays = (el: HTMLElement) => {
    ensureOverlay(el, "raurus-launcher");
    ensureOverlay(el, "raurus-id-tooltip");
    ensureOverlay(el, "raurus-drawer");
};

export const {
    Root: RaurusProviderElement,
    Editable: RaurusEditableElement,
    IdTooltip: RaurusIdTooltipElement,
    Launcher: RaurusLauncherElement,
    Drawer: RaurusDrawerElement,
} = createParts(raurus, {
    root: {
        tag: "raurus-provider",
        display: "contents",
        render: ensureOverlays,
        api: [
            "getEditMode",
            "setEditMode",
            "getCanEdit",
            "getDashboardUrl",
            "getSaveStatus",
            "canSave",
            "requestSave",
            "canPublish",
            "requestPublish",
            "exitEditMode",
            "getSelectedId",
            "select",
            "deselect",
            "getEditingId",
            "startEditing",
            "stopEditing",
            "getById",
            "getInitialPlaceholder",
            "getPlaceholderIds",
            "replacePlaceholders",
            "upsertPlaceholder",
            "registerPlaceholder",
            "subscribePlaceholders",
            "resolveImage",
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
    launcher: {
        tag: "raurus-launcher",
        display: "contents",
    },
    drawer: {
        tag: "raurus-drawer",
        display: "block",
    },
});
