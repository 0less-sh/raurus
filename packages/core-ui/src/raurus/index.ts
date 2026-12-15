import { definePrimitive } from "@ui-sdk/core";

import { createRaurusApi } from "./api";
import { createSlots } from "./slots";
import type { RaurusOptions, RaurusState } from "./types";

export type {
    EditModeChangeReason,
    EditingChangeReason,
    RaurusOptions,
    SelectedChangeReason,
} from "./types";

export const raurus = definePrimitive({
    name: "raurus",
    options: {
        enableEdit: "boolean",
        initialPlaceholders: "value",
        onEditModeChange: "callback",
        onSelectedChange: "callback",
        onEditingChange: "callback",
    },
    state: (options: RaurusOptions): RaurusState => ({
        editMode: options.enableEdit ?? false,
        selected: [],
        editing: null,
        hoveredId: null,
    }),
    sync: (options) =>
        options.enableEdit === undefined
            ? {}
            : { editMode: options.enableEdit },
    api: (context) => createRaurusApi(context),
    slots: (slot) => createSlots(slot),
});
