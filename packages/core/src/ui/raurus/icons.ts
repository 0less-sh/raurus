export const ICON_NAME_ENUM = {
    ALERT: "alert",
    BOLD: "bold",
    CLOSE: "close",
    CURSOR: "cursor",
    CHEVRON_LEFT: "chevronLeft",
    CHEVRON_RIGHT: "chevronRight",
    IMAGE: "image",
    ITALIC: "italic",
    LINK: "link",
    LOGOUT: "logout",
    MOON: "moon",
    MORE: "more",
    PIN: "pin",
    PENCIL: "pencil",
    PUBLISH: "publish",
    RESIZE: "resize",
    SAVE: "save",
    SUN: "sun",
    TEXT: "text",
    TRASH: "trash",
    UNDERLINE: "underline",
    UPLOAD: "upload",
} as const;

export type RaurusIconName =
    (typeof ICON_NAME_ENUM)[keyof typeof ICON_NAME_ENUM];

export const ICON_NAMES = [
    ICON_NAME_ENUM.ALERT,
    ICON_NAME_ENUM.BOLD,
    ICON_NAME_ENUM.CLOSE,
    ICON_NAME_ENUM.CURSOR,
    ICON_NAME_ENUM.CHEVRON_LEFT,
    ICON_NAME_ENUM.CHEVRON_RIGHT,
    ICON_NAME_ENUM.IMAGE,
    ICON_NAME_ENUM.ITALIC,
    ICON_NAME_ENUM.LINK,
    ICON_NAME_ENUM.LOGOUT,
    ICON_NAME_ENUM.MOON,
    ICON_NAME_ENUM.MORE,
    ICON_NAME_ENUM.PIN,
    ICON_NAME_ENUM.PENCIL,
    ICON_NAME_ENUM.PUBLISH,
    ICON_NAME_ENUM.RESIZE,
    ICON_NAME_ENUM.SAVE,
    ICON_NAME_ENUM.SUN,
    ICON_NAME_ENUM.TEXT,
    ICON_NAME_ENUM.TRASH,
    ICON_NAME_ENUM.UNDERLINE,
    ICON_NAME_ENUM.UPLOAD,
] as const satisfies readonly RaurusIconName[];

export const DEFAULT_ICON_SIZE = 14;

export const ICON_PATHS = {
    [ICON_NAME_ENUM.ALERT]: [
        "M12 9v4",
        "M12 17h.01",
        "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z",
    ],
    [ICON_NAME_ENUM.BOLD]: [
        "M6 4h8a4 4 0 0 1 0 8H6z",
        "M6 12h9a4 4 0 0 1 0 8H6z",
    ],
    [ICON_NAME_ENUM.CLOSE]: ["M18 6 6 18", "m6 6 12 12"],
    [ICON_NAME_ENUM.CURSOR]: ["M4 4l7.07 17 2.51-7.39L21 11.07z"],
    [ICON_NAME_ENUM.CHEVRON_LEFT]: ["m15 18-6-6 6-6"],
    [ICON_NAME_ENUM.CHEVRON_RIGHT]: ["m9 18 6-6-6-6"],
    [ICON_NAME_ENUM.IMAGE]: [
        "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
        "M9 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
        "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21",
    ],
    [ICON_NAME_ENUM.ITALIC]: ["M19 4h-9", "M14 20H5", "M15 4 9 20"],
    [ICON_NAME_ENUM.LINK]: [
        "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
        "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
    ],
    [ICON_NAME_ENUM.LOGOUT]: [
        "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
        "m16 17 5-5-5-5",
        "M21 12H9",
    ],
    [ICON_NAME_ENUM.MORE]: ["M5 12h.01", "M12 12h.01", "M19 12h.01"],
    [ICON_NAME_ENUM.MOON]: ["M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"],
    [ICON_NAME_ENUM.PIN]: [
        "M12 17v5",
        "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z",
    ],
    [ICON_NAME_ENUM.PENCIL]: [
        "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
        "m15 5 4 4",
    ],
    [ICON_NAME_ENUM.PUBLISH]: ["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"],
    [ICON_NAME_ENUM.RESIZE]: ["m21 15-6 6", "m21 9-12 12", "M21 3 3 21"],
    [ICON_NAME_ENUM.SAVE]: [
        "M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
        "M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7",
        "M7 3v4a1 1 0 0 0 1 1h7",
    ],
    [ICON_NAME_ENUM.SUN]: [
        "M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8z",
        "M12 2v2",
        "M12 20v2",
        "m4.93 4.93 1.41 1.41",
        "m17.66 17.66 1.41 1.41",
        "M2 12h2",
        "M20 12h2",
        "m6.34 17.66-1.41 1.41",
        "m19.07 4.93-1.41 1.41",
    ],
    [ICON_NAME_ENUM.TEXT]: ["M4 7V4h16v3", "M9 20h6", "M12 4v16"],
    [ICON_NAME_ENUM.TRASH]: [
        "M3 6h18",
        "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
        "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
        "M10 11v6",
        "M14 11v6",
    ],
    [ICON_NAME_ENUM.UNDERLINE]: ["M6 4v6a6 6 0 0 0 12 0V4", "M4 20h16"],
    [ICON_NAME_ENUM.UPLOAD]: [
        "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
        "m17 8-5-5-5 5",
        "M12 3v12",
    ],
} as const satisfies Record<RaurusIconName, readonly string[]>;

export const createIcon = (
    doc: Document,
    name: RaurusIconName,
    size = DEFAULT_ICON_SIZE
) => {
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.dataset["raurusIcon"] = name;

    for (const d of ICON_PATHS[name]) {
        const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        svg.append(path);
    }

    return svg;
};
