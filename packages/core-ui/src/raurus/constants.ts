import { RAURUS_MESSAGES_EN, RAURUS_MESSAGE_KEY_ENUM } from "@raurus/shared";

export const DEFAULT_DASHBOARD_URL = "/_raurus";

export const DEFAULT_DRAWER_HINT_KEY = RAURUS_MESSAGE_KEY_ENUM.DRAWER_HINT;

export const DEFAULT_DRAWER_HINT = RAURUS_MESSAGES_EN[DEFAULT_DRAWER_HINT_KEY];

export const EDIT_MODE_CHANGE_REASON_ENUM = {
    PRESS: "press",
    IMPERATIVE: "imperative",
} as const;

export type EditModeChangeReason =
    (typeof EDIT_MODE_CHANGE_REASON_ENUM)[keyof typeof EDIT_MODE_CHANGE_REASON_ENUM];

export const EDIT_MODE_CHANGE_REASONS = [
    EDIT_MODE_CHANGE_REASON_ENUM.PRESS,
    EDIT_MODE_CHANGE_REASON_ENUM.IMPERATIVE,
] as const satisfies readonly EditModeChangeReason[];

export const PLACEHOLDER_CHANGE_REASON_ENUM = {
    CAPTURE: "capture",
    EDITABLE: "editable",
    DRAWER: "drawer",
    IMPERATIVE: "imperative",
} as const;

export type PlaceholderChangeReason =
    (typeof PLACEHOLDER_CHANGE_REASON_ENUM)[keyof typeof PLACEHOLDER_CHANGE_REASON_ENUM];

export const PLACEHOLDER_CHANGE_REASONS = [
    PLACEHOLDER_CHANGE_REASON_ENUM.CAPTURE,
    PLACEHOLDER_CHANGE_REASON_ENUM.EDITABLE,
    PLACEHOLDER_CHANGE_REASON_ENUM.DRAWER,
    PLACEHOLDER_CHANGE_REASON_ENUM.IMPERATIVE,
] as const satisfies readonly PlaceholderChangeReason[];

export const SAVE_STATUS_ENUM = {
    IDLE: "idle",
    SAVING: "saving",
    SAVED: "saved",
    PUBLISHED: "published",
    ERROR: "error",
} as const;

export type SaveStatus =
    (typeof SAVE_STATUS_ENUM)[keyof typeof SAVE_STATUS_ENUM];

export const SAVE_STATUSES = [
    SAVE_STATUS_ENUM.IDLE,
    SAVE_STATUS_ENUM.SAVING,
    SAVE_STATUS_ENUM.SAVED,
    SAVE_STATUS_ENUM.PUBLISHED,
    SAVE_STATUS_ENUM.ERROR,
] as const satisfies readonly SaveStatus[];

export const SAVE_REQUEST_REASON_ENUM = {
    BUTTON: "button",
    EXIT: "exit",
} as const;

export type SaveRequestReason =
    (typeof SAVE_REQUEST_REASON_ENUM)[keyof typeof SAVE_REQUEST_REASON_ENUM];

export const SAVE_REQUEST_REASONS = [
    SAVE_REQUEST_REASON_ENUM.BUTTON,
    SAVE_REQUEST_REASON_ENUM.EXIT,
] as const satisfies readonly SaveRequestReason[];

export const SELECTED_CHANGE_REASON_ENUM = {
    ITEM_PRESS: "item-press",
    IMPERATIVE: "imperative",
    OUTSIDE_PRESS: "outside-press",
} as const;

export type SelectedChangeReason =
    (typeof SELECTED_CHANGE_REASON_ENUM)[keyof typeof SELECTED_CHANGE_REASON_ENUM];

export const SELECTED_CHANGE_REASONS = [
    SELECTED_CHANGE_REASON_ENUM.ITEM_PRESS,
    SELECTED_CHANGE_REASON_ENUM.IMPERATIVE,
    SELECTED_CHANGE_REASON_ENUM.OUTSIDE_PRESS,
] as const satisfies readonly SelectedChangeReason[];

export const EDITING_CHANGE_REASON_ENUM = {
    ITEM_PRESS: "item-press",
    FOCUS_OUT: "focus-out",
    OUTSIDE_PRESS: "outside-press",
    IMPERATIVE: "imperative",
} as const;

export type EditingChangeReason =
    (typeof EDITING_CHANGE_REASON_ENUM)[keyof typeof EDITING_CHANGE_REASON_ENUM];

export const EDITING_CHANGE_REASONS = [
    EDITING_CHANGE_REASON_ENUM.ITEM_PRESS,
    EDITING_CHANGE_REASON_ENUM.FOCUS_OUT,
    EDITING_CHANGE_REASON_ENUM.OUTSIDE_PRESS,
    EDITING_CHANGE_REASON_ENUM.IMPERATIVE,
] as const satisfies readonly EditingChangeReason[];
