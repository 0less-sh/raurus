import { definePrimitive } from "@ui-sdk/core";

import { createRaurusApi } from "./api";
import {
    DEFAULT_DRAWER_HINT,
    SAVE_STATUS_ENUM,
    SAVE_STATUSES,
} from "./constants";
import type { SaveStatus } from "./constants";
import { createSlots } from "./slots";
import type { RaurusOptions, RaurusState } from "./types";

export {
    createRaurusContextValue,
    createRaurusPlaceholderRegistry,
} from "./context";

export type { RaurusContextValue, RaurusPlaceholderRegistry } from "./context";

export { toRaurusOptions } from "./options";

export type {
    EditableProps,
    EditModeChangeReason,
    EditingChangeReason,
    ImageResolver,
    PlaceholderChangeReason,
    PlaceholderListener,
    PublishHandler,
    RaurusApi,
    RaurusOptions,
    RaurusState,
    SaveHandler,
    SaveRequestDetails,
    SaveRequestReason,
    SaveStatus,
    SelectedChangeReason,
} from "./types";

const isSaveStatus = (value: string | undefined): value is SaveStatus =>
    SAVE_STATUSES.some((status) => status === value);

const normalizeSaveStatus = (value: string | undefined) =>
    isSaveStatus(value) ? value : SAVE_STATUS_ENUM.IDLE;

const createRaurusState: (options: RaurusOptions) => RaurusState = (
    options
) => ({
    editMode: options.enableEdit ?? false,
    selected: [],
    editing: null,
    hoveredId: null,
    canEdit: options.canEdit ?? false,
    hasAdminSurface: options.hasAdminSurface ?? true,
    drawerHint: options.drawerHint ?? DEFAULT_DRAWER_HINT,
    saveStatus: normalizeSaveStatus(options.saveStatus),
    publishable: options.publishable ?? true,
    hasUnpublishedDraft: options.hasUnpublishedDraft ?? false,
});

export const raurus = definePrimitive({
    name: "raurus",
    options: {
        enableEdit: "boolean",
        canEdit: "boolean",
        dashboardUrl: "string",
        hasAdminSurface: "boolean",
        drawerHint: "string",
        saveStatus: "string",
        onSave: "value",
        onPublish: "value",
        publishable: "boolean",
        hasUnpublishedDraft: "boolean",
        initialPlaceholders: "value",
        onEditModeChange: "callback",
        onSelectedChange: "callback",
        onEditingChange: "callback",
        onPlaceholderChange: "callback",
        resolveImage: "value",
    },
    state: createRaurusState,
    sync: (options) => {
        const synced = {
            canEdit: options.canEdit ?? false,
            hasAdminSurface: options.hasAdminSurface ?? true,
            drawerHint: options.drawerHint ?? DEFAULT_DRAWER_HINT,
            saveStatus: normalizeSaveStatus(options.saveStatus),
            publishable: options.publishable ?? true,
            hasUnpublishedDraft: options.hasUnpublishedDraft ?? false,
        };

        if (options.enableEdit === undefined) {
            return synced;
        }

        return { editMode: options.enableEdit, ...synced };
    },
    api: (context) => createRaurusApi(context),
    slots: (slot) => createSlots(slot),
});
