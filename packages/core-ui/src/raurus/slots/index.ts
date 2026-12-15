import type { SlotFactory } from "@ui-sdk/core";

import type { RaurusApi, RaurusState } from "../types";
import { createEditableSlot } from "./editable";
import { createIdTooltipSlot } from "./id-tooltip";
import { createRootSlot } from "./root";

export const createSlots = (slot: SlotFactory<RaurusState, RaurusApi>) => ({
    root: createRootSlot(slot),
    editable: createEditableSlot(slot),
    "id-tooltip": createIdTooltipSlot(slot),
});
