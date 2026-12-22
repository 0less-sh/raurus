import { definePrimitive } from "@ui-sdk/core";

import { createRaurusApi } from "./api";
import { createSlots } from "./slots";
import type { RaurusOptions, RaurusState, SaveStatus } from "./types";

export { DEFAULT_DASHBOARD_URL } from "./types";

export type {
    EditableProps,
    EditModeChangeReason,
    EditingChangeReason,
    ImageResolver,
    PlaceholderChangeReason,
    PlaceholderListener,
    RaurusApi,
    RaurusOptions,
    RaurusState,
    SaveHandler,
    SaveRequestDetails,
    SaveRequestReason,
    SaveStatus,
    SelectedChangeReason,
} from "./types";

const normalizeSaveStatus = (value: string | undefined): SaveStatus => {
    if (
        value === "saving" ||
        value === "saved" ||
        value === "published" ||
        value === "error" ||
        value === "idle"
    ) {
        return value;
    }
    return "idle";
};

export const raurus = definePrimitive({
    name: "raurus",
    options: {
        enableEdit: "boolean",
        canEdit: "boolean",
        dashboardUrl: "string",
        saveStatus: "string",
        onSave: "value",
        onPublish: "value",
        initialPlaceholders: "value",
        onEditModeChange: "callback",
        onSelectedChange: "callback",
        onEditingChange: "callback",
        onPlaceholderChange: "callback",
        resolveImage: "value",
    },
    state: (options: RaurusOptions): RaurusState => ({
        editMode: options.enableEdit ?? false,
        selected: [],
        editing: null,
        hoveredId: null,
        canEdit: options.canEdit ?? false,
        saveStatus: normalizeSaveStatus(options.saveStatus),
    }),
    sync: (options) => ({
        ...(options.enableEdit === undefined
            ? {}
            : { editMode: options.enableEdit }),
        canEdit: options.canEdit ?? false,
        saveStatus: normalizeSaveStatus(options.saveStatus),
    }),
    api: (context) => createRaurusApi(context),
    slots: (slot) => createSlots(slot),
});
