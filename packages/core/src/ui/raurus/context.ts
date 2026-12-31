import { isDev } from "@/util/dev";

import type { RaurusApi, RaurusState } from "./types";

export interface RaurusContextValue extends RaurusApi {
    state: RaurusState;
    editMode: boolean;
    selectedId: string | null;
    editingId: string | null;
}

export interface RaurusPlaceholderRegistry {
    register: (id: string) => () => void;
}

export const createRaurusContextValue = (
    api: RaurusApi,
    readState: () => RaurusState
) => {
    const result: RaurusContextValue = {
        getEditMode: api.getEditMode,
        setEditMode: api.setEditMode,
        getCanEdit: api.getCanEdit,
        getDashboardUrl: api.getDashboardUrl,
        getSaveStatus: api.getSaveStatus,
        canSave: api.canSave,
        requestSave: api.requestSave,
        canPublish: api.canPublish,
        requestPublish: api.requestPublish,
        exitEditMode: api.exitEditMode,
        getSelectedId: api.getSelectedId,
        select: api.select,
        deselect: api.deselect,
        getEditingId: api.getEditingId,
        startEditing: api.startEditing,
        stopEditing: api.stopEditing,
        getById: api.getById,
        getInitialPlaceholder: api.getInitialPlaceholder,
        getPlaceholderIds: api.getPlaceholderIds,
        replacePlaceholders: api.replacePlaceholders,
        upsertPlaceholder: api.upsertPlaceholder,
        registerPlaceholder: api.registerPlaceholder,
        subscribePlaceholders: api.subscribePlaceholders,
        resolveImage: api.resolveImage,
        elementOf: api.elementOf,
        handleClick: api.handleClick,
        handleFocusOut: api.handleFocusOut,
        handleMouseEnter: api.handleMouseEnter,
        handleMouseLeave: api.handleMouseLeave,
        get state() {
            return readState();
        },
        get editMode() {
            return readState().editMode;
        },
        get selectedId() {
            return readState().selected[0] ?? null;
        },
        get editingId() {
            return readState().editing;
        },
    };

    return result;
};

export const createRaurusPlaceholderRegistry = () => {
    const counts = new Map<string, number>();

    const registry: RaurusPlaceholderRegistry = {
        register: (id: string) => {
            const count = (counts.get(id) ?? 0) + 1;
            counts.set(id, count);

            if (count === 2 && isDev()) {
                console.warn(
                    `[Raurus] Duplicate placeholder id "${id}". Each placeholder on a Page needs a unique id; stored content is shared for duplicate ids.`
                );
            }

            return () => {
                const current = counts.get(id) ?? 0;

                if (current <= 1) {
                    counts.delete(id);
                } else {
                    counts.set(id, current - 1);
                }
            };
        },
    };

    return registry;
};
