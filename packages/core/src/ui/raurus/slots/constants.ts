import { SAVE_STATUS_ENUM, SAVE_STATUSES } from "../constants";

export const DRAWER_MARGIN = 12;
export const DRAWER_GAP = 12;
export const DRAWER_MIN_WIDTH = 320;
export const DRAWER_MIN_HEIGHT = 220;
export const DRAWER_DEFAULT_WIDTH = 360;
export const DRAWER_DEFAULT_HEIGHT = 300;

export const DRAWER_MODE_STORAGE_KEY = "raurus.drawer.mode";
export const DRAWER_POSITION_STORAGE_KEY = "raurus.drawer.position";
export const DRAWER_SIZE_STORAGE_KEY = "raurus.drawer.size";

export const DRAWER_MODE_ENUM = {
    AUTO: "auto",
    DRAGGABLE: "draggable",
} as const;

export type DrawerMode =
    (typeof DRAWER_MODE_ENUM)[keyof typeof DRAWER_MODE_ENUM];

export const DRAWER_MODES = [
    DRAWER_MODE_ENUM.AUTO,
    DRAWER_MODE_ENUM.DRAGGABLE,
] as const satisfies readonly DrawerMode[];

export const DRAWER_SIDE_ENUM = {
    TOP: "top",
    RIGHT: "right",
    BOTTOM: "bottom",
    LEFT: "left",
} as const;

export type DrawerSide =
    (typeof DRAWER_SIDE_ENUM)[keyof typeof DRAWER_SIDE_ENUM];

export const DRAWER_SIDES = [
    DRAWER_SIDE_ENUM.TOP,
    DRAWER_SIDE_ENUM.RIGHT,
    DRAWER_SIDE_ENUM.BOTTOM,
    DRAWER_SIDE_ENUM.LEFT,
] as const satisfies readonly DrawerSide[];

export const DRAWER_STATUS_ENUM = {
    ...SAVE_STATUS_ENUM,
    UNCHANGED: "unchanged",
} as const;

export type DrawerStatus =
    (typeof DRAWER_STATUS_ENUM)[keyof typeof DRAWER_STATUS_ENUM];

export const DRAWER_STATUSES = [
    ...SAVE_STATUSES,
    DRAWER_STATUS_ENUM.UNCHANGED,
] as const satisfies readonly DrawerStatus[];

export const FORMAT_TAG_ENUM = {
    STRONG: "strong",
    EM: "em",
    U: "u",
} as const;

export type FormatTag = (typeof FORMAT_TAG_ENUM)[keyof typeof FORMAT_TAG_ENUM];

export const FORMAT_TAGS = [
    FORMAT_TAG_ENUM.STRONG,
    FORMAT_TAG_ENUM.EM,
    FORMAT_TAG_ENUM.U,
] as const satisfies readonly FormatTag[];
