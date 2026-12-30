import type { RaurusApi, RaurusState } from "@raurus/core";
import type { InjectionKey } from "vue";

export interface RaurusContextValue extends RaurusApi {
    state: RaurusState;
    editMode: boolean;
    selectedId: string | null;
    editingId: string | null;
}

export interface RaurusPlaceholderRegistry {
    register: (id: string) => () => void;
}

export const RaurusContextKey: InjectionKey<RaurusContextValue> =
    Symbol("RaurusContext");

export const RaurusPlaceholderRegistryKey: InjectionKey<RaurusPlaceholderRegistry> =
    Symbol("RaurusPlaceholderRegistry");

export const createRaurusContext = (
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
