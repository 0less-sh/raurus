export const DEFAULT_DASHBOARD_URL = "/_raurus";

export const DRAWER_MARGIN = 12;
export const DRAWER_GAP = 12;
export const DRAWER_MIN_WIDTH = 320;
export const DRAWER_MIN_HEIGHT = 220;
export const DRAWER_DEFAULT_WIDTH = 360;
export const DRAWER_DEFAULT_HEIGHT = 300;

export const DRAWER_MODE_STORAGE_KEY = "raurus.drawer.mode";
export const DRAWER_POSITION_STORAGE_KEY = "raurus.drawer.position";
export const DRAWER_SIZE_STORAGE_KEY = "raurus.drawer.size";

export const DRAWER_MODES = ["auto", "draggable"] as const;
export type DrawerMode = (typeof DRAWER_MODES)[number];

export const DRAWER_SIDES = ["top", "right", "bottom", "left"] as const;
export type DrawerSide = (typeof DRAWER_SIDES)[number];

export const EDIT_MODE_CHANGE_REASONS = ["press", "imperative"] as const;
export type EditModeChangeReason = (typeof EDIT_MODE_CHANGE_REASONS)[number];

export const PLACEHOLDER_CHANGE_REASONS = [
    "capture",
    "editable",
    "drawer",
    "imperative",
] as const;
export type PlaceholderChangeReason =
    (typeof PLACEHOLDER_CHANGE_REASONS)[number];

export const SAVE_STATUSES = [
    "idle",
    "saving",
    "saved",
    "published",
    "error",
] as const;
export type SaveStatus = (typeof SAVE_STATUSES)[number];

export const SAVE_REQUEST_REASONS = ["button", "exit"] as const;
export type SaveRequestReason = (typeof SAVE_REQUEST_REASONS)[number];

export const SELECTED_CHANGE_REASONS = [
    "item-press",
    "imperative",
    "outside-press",
] as const;
export type SelectedChangeReason = (typeof SELECTED_CHANGE_REASONS)[number];

export const EDITING_CHANGE_REASONS = [
    "item-press",
    "focus-out",
    "outside-press",
    "imperative",
] as const;
export type EditingChangeReason = (typeof EDITING_CHANGE_REASONS)[number];

export const DRAWER_STATUSES = [...SAVE_STATUSES, "unchanged"] as const;
export type DrawerStatus = (typeof DRAWER_STATUSES)[number];

export const FORMAT_TAGS = ["strong", "em", "u"] as const;
export type FormatTag = (typeof FORMAT_TAGS)[number];

export const PLACEHOLDER_TYPE_TEXT = "text";
export const PLACEHOLDER_TYPE_IMAGE = "image";
export const PLACEHOLDER_TYPE_LINK = "link";
export const PLACEHOLDER_TYPES = [
    PLACEHOLDER_TYPE_TEXT,
    PLACEHOLDER_TYPE_IMAGE,
    PLACEHOLDER_TYPE_LINK,
] as const;
export type PlaceholderType = (typeof PLACEHOLDER_TYPES)[number];

export const DEFAULT_ICON_SIZE = 14;

export const ICON_PATHS = {
    alert: [
        "M12 9v4",
        "M12 17h.01",
        "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z",
    ],
    bold: ["M6 4h8a4 4 0 0 1 0 8H6z", "M6 12h9a4 4 0 0 1 0 8H6z"],
    close: ["M18 6 6 18", "m6 6 12 12"],
    cursor: ["M4 4l7.07 17 2.51-7.39L21 11.07z"],
    chevronLeft: ["m15 18-6-6 6-6"],
    chevronRight: ["m9 18 6-6-6-6"],
    image: [
        "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
        "M9 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
        "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21",
    ],
    italic: ["M19 4h-9", "M14 20H5", "M15 4 9 20"],
    link: [
        "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
        "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
    ],
    logout: [
        "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
        "m16 17 5-5-5-5",
        "M21 12H9",
    ],
    more: ["M5 12h.01", "M12 12h.01", "M19 12h.01"],
    pin: [
        "M12 17v5",
        "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z",
    ],
    pencil: [
        "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
        "m15 5 4 4",
    ],
    publish: ["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"],
    resize: ["m21 15-6 6", "m21 9-12 12", "M21 3 3 21"],
    save: [
        "M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
        "M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7",
        "M7 3v4a1 1 0 0 0 1 1h7",
    ],
    text: ["M4 7V4h16v3", "M9 20h6", "M12 4v16"],
    trash: [
        "M3 6h18",
        "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
        "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
        "M10 11v6",
        "M14 11v6",
    ],
    underline: ["M6 4v6a6 6 0 0 0 12 0V4", "M4 20h16"],
    upload: [
        "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
        "m17 8-5-5-5 5",
        "M12 3v12",
    ],
} as const satisfies Record<string, readonly string[]>;
export type RaurusIconName = keyof typeof ICON_PATHS;
