import {
    RAURUS_MESSAGE_KEY_ENUM,
    translateRaurusMessage,
} from "@raurus/shared";
import type {
    RaurusMessageKey,
    RaurusMessageValues,
    RaurusTranslator,
} from "@raurus/shared";
import type { SlotFactory } from "@ui-sdk/core";

import type { Data } from "@/placeholders";
import { PLACEHOLDER_TYPE_ENUM } from "@/placeholders/constants";

import { PLACEHOLDER_CHANGE_REASON_ENUM, SAVE_STATUS_ENUM } from "../constants";
import { ICON_NAME_ENUM, createIcon } from "../icons";
import type { RaurusIconName } from "../icons";
import type { RaurusApi, RaurusState } from "../types";
import {
    DRAWER_DEFAULT_HEIGHT,
    DRAWER_DEFAULT_WIDTH,
    DRAWER_GAP,
    DRAWER_MARGIN,
    DRAWER_MIN_HEIGHT,
    DRAWER_MIN_WIDTH,
    DRAWER_MODE_ENUM,
    DRAWER_MODE_STORAGE_KEY,
    DRAWER_POSITION_STORAGE_KEY,
    DRAWER_SIDE_ENUM,
    DRAWER_SIZE_STORAGE_KEY,
    DRAWER_STATUS_ENUM,
    FORMAT_TAG_ENUM,
} from "./constants";
import type {
    DrawerMode,
    DrawerSide,
    DrawerStatus,
    FormatTag,
} from "./constants";

type TextData = Extract<Data, { type: (typeof PLACEHOLDER_TYPE_ENUM)["TEXT"] }>;

type LinkData = Extract<Data, { type: (typeof PLACEHOLDER_TYPE_ENUM)["LINK"] }>;

type ImageData = Extract<
    Data,
    { type: (typeof PLACEHOLDER_TYPE_ENUM)["IMAGE"] }
>;

interface DrawerPosition {
    left: number;
    top: number;
}

interface DrawerSize {
    width: number;
    height: number;
}

const isFiniteNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);

const isPositiveFiniteNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value) && value > 0;

const isDrawerPosition = (value: unknown): value is DrawerPosition => {
    if (typeof value !== "object" || value === null) {
        return false;
    }

    if (!("left" in value) || !("top" in value)) {
        return false;
    }

    return isFiniteNumber(value.left) && isFiniteNumber(value.top);
};

const isDrawerSize = (value: unknown): value is DrawerSize => {
    if (typeof value !== "object" || value === null) {
        return false;
    }

    if (!("width" in value) || !("height" in value)) {
        return false;
    }

    return (
        isPositiveFiniteNumber(value.width) &&
        isPositiveFiniteNumber(value.height)
    );
};

const readStoredValue = (view: Window | null, key: string) => {
    if (view === null) {
        return null;
    }

    try {
        const stored = view.localStorage.getItem(key);

        // SAFETY: JSON.parse returns an arbitrary JSON value; the callers validate it with type predicates.
        return stored === null ? null : (JSON.parse(stored) as unknown);
    } catch {
        return null;
    }
};

const writeStoredValue = (
    view: Window | null,
    key: string,
    value: DrawerPosition | DrawerSize
) => {
    if (view === null) {
        return;
    }

    try {
        view.localStorage.setItem(key, JSON.stringify(value));
    } catch (error: unknown) {
        if (!(error instanceof DOMException)) {
            throw error;
        }
    }
};

const removeStoredValue = (view: Window | null, key: string) => {
    if (view === null) {
        return;
    }

    try {
        view.localStorage.removeItem(key);
    } catch (error: unknown) {
        if (!(error instanceof DOMException)) {
            throw error;
        }
    }
};

const readStoredDrawerMode = (view: Window | null) => {
    if (view === null) {
        return DRAWER_MODE_ENUM.AUTO;
    }

    try {
        const stored = view.localStorage.getItem(DRAWER_MODE_STORAGE_KEY);

        return stored === DRAWER_MODE_ENUM.DRAGGABLE || stored === "current"
            ? DRAWER_MODE_ENUM.DRAGGABLE
            : DRAWER_MODE_ENUM.AUTO;
    } catch {
        return DRAWER_MODE_ENUM.AUTO;
    }
};

const writeStoredDrawerMode = (view: Window | null, mode: DrawerMode) => {
    if (view === null) {
        return;
    }

    try {
        view.localStorage.setItem(DRAWER_MODE_STORAGE_KEY, mode);
    } catch (error: unknown) {
        if (!(error instanceof DOMException)) {
            throw error;
        }
    }
};

const readStoredDrawerPosition = (view: Window | null) => {
    const stored = readStoredValue(view, DRAWER_POSITION_STORAGE_KEY);

    return isDrawerPosition(stored) ? stored : null;
};

const writeStoredDrawerPosition = (
    view: Window | null,
    position: DrawerPosition
) => {
    writeStoredValue(view, DRAWER_POSITION_STORAGE_KEY, position);
};

const clearStoredDrawerPosition = (view: Window | null) => {
    removeStoredValue(view, DRAWER_POSITION_STORAGE_KEY);
};

const readStoredDrawerSize = (view: Window | null) => {
    const stored = readStoredValue(view, DRAWER_SIZE_STORAGE_KEY);

    return isDrawerSize(stored) ? stored : null;
};

const writeStoredDrawerSize = (view: Window | null, size: DrawerSize) => {
    writeStoredValue(view, DRAWER_SIZE_STORAGE_KEY, size);
};

const createLogo = (doc: Document) => {
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 56 56");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    const background = doc.createElementNS(
        "http://www.w3.org/2000/svg",
        "rect"
    );

    background.setAttribute("width", "56");
    background.setAttribute("height", "56");
    background.setAttribute("rx", "20");
    background.setAttribute("fill", "#2563eb");

    const mark = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    mark.setAttribute(
        "d",
        "M22 12h12c12.15 0 22 9.85 22 22s-9.85 22-22 22H22V12Zm12 32c5.52 0 10-4.48 10-10s-4.48-10-10-10h-2v20h2Z"
    );
    mark.setAttribute("fill", "#f8fafc");

    svg.append(background, mark);

    return svg;
};

const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), max);

interface FormController {
    root: HTMLElement;
    sync: (data: Data) => void;
}

const drawerSide = (target: HTMLElement | undefined, view: Window | null) => {
    if (target === undefined || view === null) {
        return DRAWER_SIDE_ENUM.BOTTOM;
    }

    const rect = target.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const candidates: readonly (readonly [DrawerSide, number])[] = [
        [DRAWER_SIDE_ENUM.TOP, centerY],
        [DRAWER_SIDE_ENUM.RIGHT, view.innerWidth - centerX],
        [DRAWER_SIDE_ENUM.BOTTOM, view.innerHeight - centerY],
        [DRAWER_SIDE_ENUM.LEFT, centerX],
    ];

    let nearest: DrawerSide = DRAWER_SIDE_ENUM.TOP;
    let distance = Number.POSITIVE_INFINITY;

    for (const [edge, currentDistance] of candidates) {
        if (currentDistance < distance) {
            distance = currentDistance;
            nearest = edge;
        }
    }

    if (nearest === DRAWER_SIDE_ENUM.TOP) {
        return DRAWER_SIDE_ENUM.BOTTOM;
    }

    if (nearest === DRAWER_SIDE_ENUM.BOTTOM) {
        return DRAWER_SIDE_ENUM.TOP;
    }

    if (nearest === DRAWER_SIDE_ENUM.LEFT) {
        return DRAWER_SIDE_ENUM.RIGHT;
    }

    return DRAWER_SIDE_ENUM.LEFT;
};

const typeIcon = (type: Data["type"] | null) => {
    if (type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return ICON_NAME_ENUM.IMAGE;
    }

    if (type === PLACEHOLDER_TYPE_ENUM.LINK) {
        return ICON_NAME_ENUM.LINK;
    }

    if (type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return ICON_NAME_ENUM.TEXT;
    }

    return ICON_NAME_ENUM.CURSOR;
};

const createField = (
    doc: Document,
    labelText: string,
    control: HTMLElement,
    icon?: RaurusIconName
) => {
    const field = doc.createElement("label");
    field.dataset["raurusField"] = "";

    const label = doc.createElement("span");
    label.dataset["raurusFieldLabel"] = "";

    if (icon !== undefined) {
        label.append(createIcon(doc, icon, 12));
    }

    label.append(labelText);
    field.append(label, control);

    return field;
};

export const createDrawerSlot = (slot: SlotFactory<RaurusState, RaurusApi>) =>
    slot({
        present: (state) => state.editMode,
        attrs: (state) => ({
            "aria-label": translateRaurusMessage(
                state.translator,
                RAURUS_MESSAGE_KEY_ENUM.DRAWER_LABEL
            ),
            "data-raurus-drawer": "",
        }),
        bind: (el, part) => {
            const doc = el.ownerDocument;
            const view = doc.defaultView;

            const t = (key: RaurusMessageKey, values?: RaurusMessageValues) =>
                translateRaurusMessage(
                    part.store.get().translator,
                    key,
                    values
                );

            const header = doc.createElement("header");
            header.dataset["raurusDrawerHeader"] = "";

            const close = doc.createElement("button");
            close.type = "button";
            close.dataset["raurusDrawerClose"] = "";
            close.append(createIcon(doc, ICON_NAME_ENUM.CLOSE, 13));
            close.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_EXIT_EDIT_MODE)
            );
            close.title = t(
                RAURUS_MESSAGE_KEY_ENUM.DRAWER_EXIT_EDIT_MODE_TITLE
            );

            const heading = doc.createElement("div");
            heading.dataset["raurusDrawerHeading"] = "";

            const actions = doc.createElement("div");
            actions.dataset["raurusDrawerActions"] = "";

            const menuWrap = doc.createElement("div");
            menuWrap.dataset["raurusDrawerMenuWrap"] = "";
            const menuToggle = doc.createElement("button");
            menuToggle.type = "button";
            menuToggle.dataset["raurusDrawerMenuToggle"] = "";
            menuToggle.setAttribute("aria-haspopup", "menu");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_OPTIONS)
            );
            menuToggle.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_OPTIONS);
            menuToggle.append(createIcon(doc, ICON_NAME_ENUM.MORE, 14));

            const menu = doc.createElement("div");
            menu.dataset["raurusDrawerMenu"] = "";
            menu.setAttribute("role", "menu");
            menu.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_OPTIONS)
            );
            menu.hidden = true;

            const positionToggle = doc.createElement("button");
            positionToggle.type = "button";
            positionToggle.dataset["raurusDrawerPositionToggle"] = "";
            positionToggle.setAttribute("role", "menuitem");
            positionToggle.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_AUTO_ARIA)
            );
            positionToggle.title = t(
                RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_PIN
            );
            const positionLabel = doc.createElement("span");
            positionLabel.dataset["raurusDrawerMenuLabel"] = "";
            positionLabel.textContent = t(
                RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_AUTO
            );
            positionToggle.append(
                createIcon(doc, ICON_NAME_ENUM.PIN, 13),
                positionLabel
            );

            const dashboardLink = doc.createElement("a");
            dashboardLink.dataset["raurusDrawerDashboard"] = "";
            dashboardLink.setAttribute("role", "menuitem");
            dashboardLink.target = "_blank";
            dashboardLink.rel = "noopener noreferrer";
            dashboardLink.title = t(
                RAURUS_MESSAGE_KEY_ENUM.DRAWER_DASHBOARD_TITLE
            );
            dashboardLink.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_DASHBOARD_ARIA)
            );
            const dashboardLabel = doc.createElement("span");
            dashboardLabel.dataset["raurusDrawerMenuLabel"] = "";
            dashboardLabel.textContent = t(
                RAURUS_MESSAGE_KEY_ENUM.DRAWER_DASHBOARD_OPEN
            );
            dashboardLink.append(createLogo(doc), dashboardLabel);

            const logoutForm = doc.createElement("form");
            logoutForm.dataset["raurusDrawerLogoutForm"] = "";
            logoutForm.method = "post";
            const logoutButton = doc.createElement("button");
            logoutButton.type = "submit";
            logoutButton.dataset["raurusDrawerLogout"] = "";
            logoutButton.setAttribute("role", "menuitem");
            logoutButton.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT);
            logoutButton.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT)
            );
            const logoutLabel = doc.createElement("span");
            logoutLabel.dataset["raurusDrawerMenuLabel"] = "";
            logoutLabel.textContent = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT);
            logoutButton.append(
                createIcon(doc, ICON_NAME_ENUM.LOGOUT, 13),
                logoutLabel
            );
            logoutForm.append(logoutButton);

            menu.append(positionToggle, dashboardLink, logoutForm);
            menuWrap.append(menuToggle, menu);

            const handle = doc.createElement("button");
            handle.type = "button";
            handle.dataset["raurusDrawerHandle"] = "";
            handle.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_MOVE)
            );
            handle.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_DRAG_TO_MOVE);

            const grip = doc.createElementNS(
                "http://www.w3.org/2000/svg",
                "svg"
            );

            grip.setAttribute("viewBox", "0 0 12 16");
            grip.setAttribute("aria-hidden", "true");
            grip.setAttribute("width", "8");
            grip.setAttribute("height", "11");

            for (const cy of [3, 8, 13]) {
                for (const cx of [3, 9]) {
                    const dot = doc.createElementNS(
                        "http://www.w3.org/2000/svg",
                        "circle"
                    );

                    dot.setAttribute("cx", String(cx));
                    dot.setAttribute("cy", String(cy));
                    dot.setAttribute("r", "1.25");
                    dot.setAttribute("fill", "currentColor");
                    grip.append(dot);
                }
            }

            handle.append(grip);

            const headingIcon = doc.createElement("span");
            headingIcon.dataset["raurusDrawerIcon"] = "";

            const title = doc.createElement("span");
            title.dataset["raurusDrawerTitle"] = "";

            const typeLabel = doc.createElement("span");
            typeLabel.dataset["raurusDrawerType"] = "";
            heading.append(headingIcon, title, typeLabel);
            actions.append(menuWrap, handle);
            header.append(close, heading, actions);

            const nav = doc.createElement("nav");
            nav.dataset["raurusDrawerNav"] = "";
            nav.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_LABEL)
            );
            const prev = doc.createElement("button");
            prev.type = "button";
            prev.dataset["raurusDrawerPrev"] = "";
            prev.append(createIcon(doc, ICON_NAME_ENUM.CHEVRON_LEFT, 13));
            prev.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_PREVIOUS)
            );
            prev.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_PREVIOUS);
            const nextButton = doc.createElement("button");
            nextButton.type = "button";
            nextButton.dataset["raurusDrawerNext"] = "";
            nextButton.append(
                createIcon(doc, ICON_NAME_ENUM.CHEVRON_RIGHT, 13)
            );
            nextButton.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_NEXT)
            );
            nextButton.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_NEXT);
            const position = doc.createElement("span");
            position.dataset["raurusDrawerPosition"] = "";
            position.setAttribute("role", "status");
            nav.append(prev, position, nextButton);

            const body = doc.createElement("div");
            body.dataset["raurusDrawerBody"] = "";

            const hint = doc.createElement("p");
            hint.dataset["raurusDrawerHint"] = "";
            hint.textContent = part.store.get().drawerHint;

            const footer = doc.createElement("footer");
            footer.dataset["raurusDrawerFooter"] = "";
            footer.hidden = true;
            const status = doc.createElement("span");
            status.dataset["raurusSaveStatus"] = DRAWER_STATUS_ENUM.IDLE;
            status.setAttribute("role", "status");
            status.setAttribute("aria-live", "polite");
            status.hidden = true;
            const publish = doc.createElement("button");
            publish.type = "button";
            publish.dataset["raurusPublish"] = "";

            const publishLabel = doc.createTextNode(
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_PUBLISH)
            );

            publish.append(
                createIcon(doc, ICON_NAME_ENUM.PUBLISH, 12),
                publishLabel
            );
            publish.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_PUBLISH_TITLE);
            footer.append(status, publish);

            const resize = doc.createElement("button");
            resize.type = "button";
            resize.dataset["raurusDrawerResize"] = "";
            resize.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_RESIZE)
            );
            resize.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_DRAG_TO_RESIZE);
            resize.append(createIcon(doc, ICON_NAME_ENUM.RESIZE, 11));

            el.replaceChildren(header, nav, hint, body, footer, resize);

            const storedSize = readStoredDrawerSize(view);

            if (storedSize !== null) {
                el.style.width = `${Math.max(DRAWER_MIN_WIDTH, storedSize.width)}px`;
                el.style.height = `${Math.max(DRAWER_MIN_HEIGHT, storedSize.height)}px`;
            }

            let cancelDrag: (() => void) | null = null;
            let cancelResize: (() => void) | null = null;
            let mode: DrawerMode = readStoredDrawerMode(view);
            let pinnedLeft: number | null = null;
            let pinnedTop: number | null = null;
            let lastPositionedId: string | null | undefined;

            const clearInlinePosition = () => {
                el.style.removeProperty("left");
                el.style.removeProperty("top");
                el.style.removeProperty("right");
                el.style.removeProperty("bottom");
                el.style.removeProperty("translate");
                el.style.removeProperty("transform");
            };

            const pinDrawer = (left: number, top: number) => {
                pinnedLeft = left;
                pinnedTop = top;
                el.dataset["raurusDragged"] = "";
                el.style.left = `${left}px`;
                el.style.top = `${top}px`;
                el.style.right = "auto";
                el.style.bottom = "auto";
                el.style.translate = "none";
                el.style.transform = "none";
            };

            const persistPinnedPosition = () => {
                if (
                    view === null ||
                    pinnedLeft === null ||
                    pinnedTop === null
                ) {
                    return;
                }

                writeStoredDrawerPosition(view, {
                    left: pinnedLeft,
                    top: pinnedTop,
                });
            };

            const applyMode = (next: DrawerMode) => {
                mode = next;
                writeStoredDrawerMode(view, mode);
                el.dataset["raurusMode"] = mode;
                const draggable = mode === DRAWER_MODE_ENUM.DRAGGABLE;
                handle.hidden = !draggable;
                positionLabel.textContent = draggable
                    ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_DRAGGABLE)
                    : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_AUTO);
                positionToggle.title = draggable
                    ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_UNPIN)
                    : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_PIN);
                positionToggle.setAttribute(
                    "aria-label",
                    draggable
                        ? t(
                              RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_DRAGGABLE_ARIA
                          )
                        : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_AUTO_ARIA)
                );
                cancelDrag?.();
                cancelResize?.();
                delete el.dataset["raurusDragged"];
                delete el.dataset["raurusDragging"];
                delete el.dataset["raurusResizing"];
                delete el.dataset["raurusSide"];
                clearInlinePosition();
                lastPositionedId = undefined;

                if (mode === DRAWER_MODE_ENUM.AUTO) {
                    clearStoredDrawerPosition(view);
                    pinnedLeft = null;
                    pinnedTop = null;
                }
            };

            const clampDragged = () => {
                if (
                    view === null ||
                    !Object.hasOwn(el.dataset, "raurusDragged")
                ) {
                    return;
                }

                if (pinnedLeft === null || pinnedTop === null) {
                    return;
                }

                const rect = el.getBoundingClientRect();

                const maxLeft = Math.max(
                    DRAWER_MARGIN,
                    view.innerWidth - rect.width - DRAWER_MARGIN
                );

                const maxTop = Math.max(
                    DRAWER_MARGIN,
                    view.innerHeight - rect.height - DRAWER_MARGIN
                );

                const nextLeft = clamp(pinnedLeft, DRAWER_MARGIN, maxLeft);
                const nextTop = clamp(pinnedTop, DRAWER_MARGIN, maxTop);

                const changed =
                    Math.abs(nextLeft - pinnedLeft) > 0.5 ||
                    Math.abs(nextTop - pinnedTop) > 0.5;

                pinnedLeft = nextLeft;
                pinnedTop = nextTop;
                el.style.left = `${nextLeft}px`;
                el.style.top = `${nextTop}px`;

                if (changed) {
                    writeStoredDrawerPosition(view, {
                        left: nextLeft,
                        top: nextTop,
                    });
                }
            };

            interface DrawerPlacement {
                left: number;
                top: number;
                side: DrawerSide;
                fits: boolean;
            }

            interface DrawerCandidate {
                side: DrawerSide;
                space: number;
                needed: number;
                left: number;
                top: number;
            }

            const computeAutoPlacement = (targetRect: DOMRect | null) => {
                if (view === null) {
                    return {
                        left: DRAWER_MARGIN,
                        top: DRAWER_MARGIN,
                        side: DRAWER_SIDE_ENUM.BOTTOM,
                        fits: true,
                    };
                }

                const viewportWidth = view.innerWidth;
                const viewportHeight = view.innerHeight;
                const drawerRect = el.getBoundingClientRect();

                const width =
                    drawerRect.width > 0
                        ? drawerRect.width
                        : DRAWER_DEFAULT_WIDTH;

                const height =
                    drawerRect.height > 0
                        ? drawerRect.height
                        : DRAWER_DEFAULT_HEIGHT;

                const maxLeft = Math.max(
                    DRAWER_MARGIN,
                    viewportWidth - width - DRAWER_MARGIN
                );

                const maxTop = Math.max(
                    DRAWER_MARGIN,
                    viewportHeight - height - DRAWER_MARGIN
                );

                const fallback: DrawerPlacement = {
                    side: DRAWER_SIDE_ENUM.BOTTOM,
                    fits: true,
                    left: clamp(
                        (viewportWidth - width) / 2,
                        DRAWER_MARGIN,
                        maxLeft
                    ),
                    top: maxTop,
                };

                if (
                    targetRect === null ||
                    (targetRect.width === 0 && targetRect.height === 0)
                ) {
                    return fallback;
                }

                const centeredLeft = clamp(
                    targetRect.left + targetRect.width / 2 - width / 2,
                    DRAWER_MARGIN,
                    maxLeft
                );

                const centeredTop = clamp(
                    targetRect.top + targetRect.height / 2 - height / 2,
                    DRAWER_MARGIN,
                    maxTop
                );

                const candidates: readonly DrawerCandidate[] = [
                    {
                        side: DRAWER_SIDE_ENUM.RIGHT,
                        space:
                            viewportWidth -
                            targetRect.right -
                            DRAWER_GAP -
                            DRAWER_MARGIN,
                        needed: width,
                        left: targetRect.right + DRAWER_GAP,
                        top: centeredTop,
                    },
                    {
                        side: DRAWER_SIDE_ENUM.BOTTOM,
                        space:
                            viewportHeight -
                            targetRect.bottom -
                            DRAWER_GAP -
                            DRAWER_MARGIN,
                        needed: height,
                        left: centeredLeft,
                        top: targetRect.bottom + DRAWER_GAP,
                    },
                    {
                        side: DRAWER_SIDE_ENUM.LEFT,
                        space: targetRect.left - DRAWER_GAP - DRAWER_MARGIN,
                        needed: width,
                        left: targetRect.left - DRAWER_GAP - width,
                        top: centeredTop,
                    },
                    {
                        side: DRAWER_SIDE_ENUM.TOP,
                        space: targetRect.top - DRAWER_GAP - DRAWER_MARGIN,
                        needed: height,
                        left: centeredLeft,
                        top: targetRect.top - DRAWER_GAP - height,
                    },
                ];

                const fitting = candidates.filter(
                    (candidate) => candidate.space >= candidate.needed
                );

                const pool = fitting.length > 0 ? fitting : candidates;
                const [first, ...rest] = pool;

                if (first === undefined) {
                    return fallback;
                }

                const scoreOf = (candidate: DrawerCandidate) =>
                    fitting.length > 0
                        ? candidate.space - candidate.needed
                        : candidate.space;

                let best = first;
                let bestScore = scoreOf(first);

                for (const candidate of rest) {
                    const score = scoreOf(candidate);

                    if (score > bestScore + 0.5) {
                        best = candidate;
                        bestScore = score;
                    }
                }

                return {
                    left: clamp(best.left, DRAWER_MARGIN, maxLeft),
                    top: clamp(best.top, DRAWER_MARGIN, maxTop),
                    side: best.side,
                    fits: fitting.length > 0,
                };
            };

            const placeAuto = (id: string | null, ensureVisible: boolean) => {
                if (view === null) {
                    return;
                }

                const target = id === null ? undefined : part.api.elementOf(id);

                let rect =
                    target === undefined
                        ? null
                        : target.getBoundingClientRect();

                if (target !== undefined && ensureVisible && rect !== null) {
                    const visible =
                        rect.top >= 0 &&
                        rect.left >= 0 &&
                        rect.bottom <= view.innerHeight &&
                        rect.right <= view.innerWidth;

                    let placement = computeAutoPlacement(rect);

                    if (!visible || !placement.fits) {
                        target.scrollIntoView({
                            block: "center",
                            inline: "nearest",
                            behavior: "instant",
                        });
                        rect = target.getBoundingClientRect();
                        placement = computeAutoPlacement(rect);

                        if (!placement.fits) {
                            let block: ScrollLogicalPosition = "center";

                            if (placement.side === DRAWER_SIDE_ENUM.BOTTOM) {
                                block = "start";
                            } else if (
                                placement.side === DRAWER_SIDE_ENUM.TOP
                            ) {
                                block = "end";
                            }

                            let inline: ScrollLogicalPosition = "nearest";

                            if (placement.side === DRAWER_SIDE_ENUM.RIGHT) {
                                inline = "start";
                            } else if (
                                placement.side === DRAWER_SIDE_ENUM.LEFT
                            ) {
                                inline = "end";
                            }

                            target.scrollIntoView({
                                block,
                                inline,
                                behavior: "instant",
                            });
                            rect = target.getBoundingClientRect();
                        }
                    }
                }

                const placement = computeAutoPlacement(rect);
                el.dataset["raurusSide"] = placement.side;
                el.style.left = `${placement.left}px`;
                el.style.top = `${placement.top}px`;
                el.style.right = "auto";
                el.style.bottom = "auto";
                el.style.translate = "none";
                el.style.transform = "none";
            };

            const updatePosition = (
                id: string | null,
                ensureVisible: boolean
            ) => {
                if (view === null) {
                    return;
                }

                if (mode === DRAWER_MODE_ENUM.AUTO) {
                    placeAuto(id, ensureVisible);

                    return;
                }

                if (Object.hasOwn(el.dataset, "raurusDragged")) {
                    clampDragged();

                    return;
                }

                const target = id === null ? undefined : part.api.elementOf(id);
                const side = drawerSide(target, view);

                if (el.dataset["raurusSide"] !== side) {
                    el.dataset["raurusSide"] = side;
                }
            };

            applyMode(mode);

            if (mode === DRAWER_MODE_ENUM.DRAGGABLE) {
                const storedPosition = readStoredDrawerPosition(view);

                if (storedPosition !== null) {
                    pinDrawer(storedPosition.left, storedPosition.top);
                    clampDragged();
                }
            }

            const onHandlePointerDown = (event: PointerEvent) => {
                if (view === null || event.button !== 0) {
                    return;
                }

                event.preventDefault();
                cancelDrag?.();
                cancelResize?.();

                const rect = el.getBoundingClientRect();

                if (mode !== DRAWER_MODE_ENUM.DRAGGABLE) {
                    applyMode(DRAWER_MODE_ENUM.DRAGGABLE);
                }

                pinDrawer(rect.left, rect.top);
                el.dataset["raurusDragging"] = "";

                const originLeft = rect.left;
                const originTop = rect.top;
                const startX = event.clientX;
                const startY = event.clientY;

                const maxLeft = Math.max(
                    DRAWER_MARGIN,
                    view.innerWidth - rect.width - DRAWER_MARGIN
                );

                const maxTop = Math.max(
                    DRAWER_MARGIN,
                    view.innerHeight - rect.height - DRAWER_MARGIN
                );

                try {
                    handle.setPointerCapture(event.pointerId);
                } catch (error: unknown) {
                    if (!(error instanceof DOMException)) {
                        throw error;
                    }
                }

                const onMove = (moveEvent: PointerEvent) => {
                    pinDrawer(
                        clamp(
                            originLeft + (moveEvent.clientX - startX),
                            DRAWER_MARGIN,
                            maxLeft
                        ),
                        clamp(
                            originTop + (moveEvent.clientY - startY),
                            DRAWER_MARGIN,
                            maxTop
                        )
                    );
                };

                const endDrag = () => {
                    delete el.dataset["raurusDragging"];
                    persistPinnedPosition();
                    doc.removeEventListener("pointermove", onMove);
                    doc.removeEventListener("pointerup", onEnd);
                    doc.removeEventListener("pointercancel", onEnd);
                    cancelDrag = null;
                };

                const onEnd = (endEvent: PointerEvent) => {
                    endDrag();

                    if (handle.hasPointerCapture(endEvent.pointerId)) {
                        handle.releasePointerCapture(endEvent.pointerId);
                    }
                };

                cancelDrag = endDrag;
                doc.addEventListener("pointermove", onMove);
                doc.addEventListener("pointerup", onEnd);
                doc.addEventListener("pointercancel", onEnd);
            };

            handle.addEventListener("pointerdown", onHandlePointerDown);

            const onResizePointerDown = (event: PointerEvent) => {
                if (view === null || event.button !== 0) {
                    return;
                }

                event.preventDefault();
                cancelDrag?.();
                cancelResize?.();

                const rect = el.getBoundingClientRect();

                if (mode !== DRAWER_MODE_ENUM.DRAGGABLE) {
                    applyMode(DRAWER_MODE_ENUM.DRAGGABLE);
                }

                pinDrawer(rect.left, rect.top);

                const originLeft = rect.left;
                const originTop = rect.top;
                const originWidth = rect.width;
                const originHeight = rect.height;
                const startX = event.clientX;
                const startY = event.clientY;

                const maxWidth = Math.max(
                    1,
                    view.innerWidth - originLeft - DRAWER_MARGIN
                );

                const maxHeight = Math.max(
                    1,
                    view.innerHeight - originTop - DRAWER_MARGIN
                );

                const minWidth = Math.min(DRAWER_MIN_WIDTH, maxWidth);
                const minHeight = Math.min(DRAWER_MIN_HEIGHT, maxHeight);
                let resizedWidth = originWidth;
                let resizedHeight = originHeight;

                el.style.width = `${originWidth}px`;
                el.style.height = `${originHeight}px`;
                el.dataset["raurusResizing"] = "";

                try {
                    resize.setPointerCapture(event.pointerId);
                } catch (error: unknown) {
                    if (!(error instanceof DOMException)) {
                        throw error;
                    }
                }

                const onMove = (moveEvent: PointerEvent) => {
                    resizedWidth = clamp(
                        originWidth + (moveEvent.clientX - startX),
                        minWidth,
                        maxWidth
                    );
                    resizedHeight = clamp(
                        originHeight + (moveEvent.clientY - startY),
                        minHeight,
                        maxHeight
                    );
                    el.style.width = `${resizedWidth}px`;
                    el.style.height = `${resizedHeight}px`;
                };

                const endResize = () => {
                    delete el.dataset["raurusResizing"];
                    writeStoredDrawerSize(view, {
                        height: resizedHeight,
                        width: resizedWidth,
                    });
                    persistPinnedPosition();
                    doc.removeEventListener("pointermove", onMove);
                    doc.removeEventListener("pointerup", onEnd);
                    doc.removeEventListener("pointercancel", onEnd);
                    cancelResize = null;
                };

                const onEnd = (endEvent: PointerEvent) => {
                    endResize();

                    if (resize.hasPointerCapture(endEvent.pointerId)) {
                        resize.releasePointerCapture(endEvent.pointerId);
                    }
                };

                cancelResize = endResize;
                doc.addEventListener("pointermove", onMove);
                doc.addEventListener("pointerup", onEnd);
                doc.addEventListener("pointercancel", onEnd);
            };

            resize.addEventListener("pointerdown", onResizePointerDown);

            let localStatus: DrawerStatus = DRAWER_STATUS_ENUM.IDLE;
            let localMessage: string | null = null;
            let localResetTimer: ReturnType<typeof setTimeout> | undefined;
            let saving = false;
            let committing = false;

            const applyStatus = () => {
                const state = part.store.get();

                const kind =
                    localStatus === DRAWER_STATUS_ENUM.IDLE
                        ? state.saveStatus
                        : localStatus;

                const { publishable } = state;
                let text = "";

                if (kind === DRAWER_STATUS_ENUM.SAVING) {
                    text = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_STATUS_SAVING);
                } else if (kind === DRAWER_STATUS_ENUM.SAVED) {
                    text = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_STATUS_SAVED);
                } else if (kind === DRAWER_STATUS_ENUM.PUBLISHED) {
                    text = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_STATUS_PUBLISHED);
                } else if (kind === DRAWER_STATUS_ENUM.UNCHANGED) {
                    text = t(
                        RAURUS_MESSAGE_KEY_ENUM.DRAWER_STATUS_NOTHING_TO_PUBLISH
                    );
                } else if (kind === DRAWER_STATUS_ENUM.ERROR) {
                    text =
                        localMessage ??
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_SAVE_FAILED);
                } else if (!publishable) {
                    text = t(
                        RAURUS_MESSAGE_KEY_ENUM.DRAWER_STATUS_NOTHING_TO_PUBLISH
                    );
                }

                status.textContent = text;
                status.dataset["raurusSaveStatus"] = kind;
                status.hidden = text.length === 0;

                if (kind === DRAWER_STATUS_ENUM.ERROR) {
                    status.title = text;
                } else {
                    status.removeAttribute("title");
                }

                publish.hidden = !part.api.canPublish();
                publish.disabled = saving || !publishable;
                publish.title = publishable
                    ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_PUBLISH_DRAFT_TITLE)
                    : t(
                          RAURUS_MESSAGE_KEY_ENUM.DRAWER_STATUS_NOTHING_TO_PUBLISH
                      );
                publish.setAttribute(
                    "aria-label",
                    publishable
                        ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_PUBLISH)
                        : t(
                              RAURUS_MESSAGE_KEY_ENUM.DRAWER_PUBLISH_DISABLED_ARIA
                          )
                );
                publishLabel.textContent = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_PUBLISH
                );
                footer.hidden =
                    form === null || (publish.hidden && status.hidden);
            };

            const setLocalStatus = (kind: DrawerStatus, message?: string) => {
                if (localResetTimer !== undefined) {
                    clearTimeout(localResetTimer);
                    localResetTimer = undefined;
                }

                localStatus = kind;
                localMessage =
                    kind === DRAWER_STATUS_ENUM.ERROR
                        ? (message ??
                          t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_SAVE_FAILED))
                        : null;
                applyStatus();

                if (
                    kind === DRAWER_STATUS_ENUM.SAVED ||
                    kind === DRAWER_STATUS_ENUM.PUBLISHED ||
                    kind === DRAWER_STATUS_ENUM.UNCHANGED
                ) {
                    localResetTimer = setTimeout(() => {
                        localResetTimer = undefined;
                        localStatus = DRAWER_STATUS_ENUM.IDLE;
                        localMessage = null;
                        applyStatus();
                    }, 1500);
                }
            };

            publish.addEventListener("click", () => {
                if (saving) {
                    return;
                }

                saving = true;
                setLocalStatus(DRAWER_STATUS_ENUM.SAVING);
                void (async () => {
                    try {
                        const didPublish = await part.api.requestPublish();
                        saving = false;
                        setLocalStatus(
                            didPublish
                                ? DRAWER_STATUS_ENUM.PUBLISHED
                                : DRAWER_STATUS_ENUM.UNCHANGED
                        );
                    } catch (error: unknown) {
                        saving = false;
                        setLocalStatus(
                            DRAWER_STATUS_ENUM.ERROR,
                            error instanceof Error && error.message.length > 0
                                ? error.message
                                : t(
                                      RAURUS_MESSAGE_KEY_ENUM.DRAWER_PUBLISH_FAILED
                                  )
                        );
                    }
                })();
            });

            close.addEventListener("click", (event) => {
                if (saving) {
                    return;
                }

                saving = true;
                setLocalStatus(DRAWER_STATUS_ENUM.SAVING);
                void (async () => {
                    try {
                        const exited = await part.api.exitEditMode(event);
                        saving = false;
                        setLocalStatus(
                            exited
                                ? DRAWER_STATUS_ENUM.SAVED
                                : DRAWER_STATUS_ENUM.IDLE
                        );
                    } catch (error: unknown) {
                        saving = false;
                        setLocalStatus(
                            DRAWER_STATUS_ENUM.ERROR,
                            error instanceof Error && error.message.length > 0
                                ? error.message
                                : undefined
                        );
                    }
                })();
            });

            const setHeader = (
                titleText: string,
                typeText: string,
                type: Data["type"] | null
            ) => {
                title.textContent = titleText;
                typeLabel.textContent = typeText;
                typeLabel.hidden = typeText.length === 0;
                const icon = typeIcon(type);

                if (headingIcon.dataset["raurusIcon"] !== icon) {
                    headingIcon.replaceChildren(createIcon(doc, icon, 13));
                }
            };

            const syncForm = (id: string, data: Data) => {
                if (
                    renderedId === id &&
                    renderedType === data.type &&
                    form !== null
                ) {
                    form.sync(data);
                }
            };

            const commitPlaceholder = (id: string, data: Data) => {
                committing = true;

                try {
                    part.api.upsertPlaceholder(
                        id,
                        data,
                        PLACEHOLDER_CHANGE_REASON_ENUM.DRAWER
                    );
                } finally {
                    committing = false;
                }

                const committed = part.api.getById(id);

                if (committed !== undefined) {
                    syncForm(id, committed);
                }
            };

            const buildTextForm: (
                formId: string,
                initial: TextData
            ) => FormController = (formId, initial) => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = PLACEHOLDER_TYPE_ENUM.TEXT;

                const toolbar = doc.createElement("div");
                toolbar.dataset["raurusToolbar"] = "";

                const editor = doc.createElement("div");
                editor.dataset["raurusRichText"] = "";
                editor.setAttribute("contenteditable", "true");
                editor.setAttribute("role", "textbox");
                editor.setAttribute("aria-multiline", "true");
                editor.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_FORM_TEXT_CONTENT)
                );
                editor.innerHTML = initial.content;

                let committedContent = initial.content;

                const commit = () => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    committedContent = editor.innerHTML;
                    commitPlaceholder(formId, {
                        placeholder_id: formId,
                        type: PLACEHOLDER_TYPE_ENUM.TEXT,
                        content: committedContent,
                    });
                };

                editor.addEventListener("input", commit);

                const applyFormat = (tag: FormatTag) => {
                    const selection = view?.getSelection();

                    if (
                        selection === null ||
                        selection === undefined ||
                        selection.rangeCount === 0 ||
                        selection.isCollapsed
                    ) {
                        return;
                    }

                    const range = selection.getRangeAt(0);

                    if (!editor.contains(range.commonAncestorContainer)) {
                        return;
                    }

                    const wrapper = doc.createElement(tag);
                    wrapper.append(range.extractContents());
                    range.insertNode(wrapper);

                    const nextRange = doc.createRange();
                    nextRange.selectNodeContents(wrapper);
                    selection.removeAllRanges();
                    selection.addRange(nextRange);
                    commit();
                };

                const commands: readonly (readonly [
                    FormatTag,
                    RaurusIconName,
                    string,
                    string,
                ])[] = [
                    [
                        FORMAT_TAG_ENUM.STRONG,
                        ICON_NAME_ENUM.BOLD,
                        "B",
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_FORM_BOLD),
                    ],
                    [
                        FORMAT_TAG_ENUM.EM,
                        ICON_NAME_ENUM.ITALIC,
                        "I",
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_FORM_ITALIC),
                    ],
                    [
                        FORMAT_TAG_ENUM.U,
                        ICON_NAME_ENUM.UNDERLINE,
                        "U",
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_FORM_UNDERLINE),
                    ],
                ];

                for (const [tag, icon, glyph, label] of commands) {
                    const button = doc.createElement("button");
                    button.type = "button";
                    button.dataset["raurusToolbarButton"] = tag;
                    button.append(createIcon(doc, icon, 12));
                    button.title = `${label} (${glyph})`;
                    button.setAttribute("aria-label", label);
                    button.addEventListener("mousedown", (event) => {
                        event.preventDefault();
                    });
                    button.addEventListener("click", () => {
                        applyFormat(tag);
                    });
                    toolbar.append(button);
                }

                root.append(toolbar, editor);

                return {
                    root,
                    sync: (data) => {
                        if (data.type !== PLACEHOLDER_TYPE_ENUM.TEXT) {
                            return;
                        }

                        if (editor.innerHTML === data.content) {
                            committedContent = data.content;

                            return;
                        }

                        if (
                            doc.activeElement === editor &&
                            data.content === committedContent
                        ) {
                            return;
                        }

                        committedContent = data.content;
                        editor.innerHTML = data.content;
                    },
                };
            };

            const buildLinkForm: (
                formId: string,
                initial: LinkData
            ) => FormController = (formId, initial) => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = PLACEHOLDER_TYPE_ENUM.LINK;

                const textInput = doc.createElement("input");
                textInput.type = "text";
                textInput.value = initial.text;

                const linkInput = doc.createElement("input");
                linkInput.type = "text";
                linkInput.inputMode = "url";
                linkInput.value = initial.link;

                const commit = () => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    commitPlaceholder(formId, {
                        placeholder_id: formId,
                        type: PLACEHOLDER_TYPE_ENUM.LINK,
                        text: textInput.value,
                        link: linkInput.value,
                    });
                };

                textInput.addEventListener("input", commit);
                linkInput.addEventListener("input", commit);

                root.append(
                    createField(
                        doc,
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_FORM_TEXT),
                        textInput,
                        ICON_NAME_ENUM.TEXT
                    ),
                    createField(
                        doc,
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_FORM_LINK),
                        linkInput,
                        ICON_NAME_ENUM.LINK
                    )
                );

                return {
                    root,
                    sync: (data) => {
                        if (data.type !== PLACEHOLDER_TYPE_ENUM.LINK) {
                            return;
                        }

                        if (textInput.value !== data.text) {
                            textInput.value = data.text;
                        }

                        if (linkInput.value !== data.link) {
                            linkInput.value = data.link;
                        }
                    },
                };
            };

            const buildImageForm: (
                formId: string,
                initial: ImageData
            ) => FormController = (formId, initial) => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = PLACEHOLDER_TYPE_ENUM.IMAGE;

                const frame = doc.createElement("div");
                frame.dataset["raurusImageFrame"] = "";

                const preview = doc.createElement("img");
                preview.dataset["raurusImagePreview"] = "";
                preview.alt = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_PREVIEW);
                preview.hidden = true;

                const empty = doc.createElement("p");
                empty.dataset["raurusImageEmpty"] = "";
                empty.textContent = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_EMPTY
                );

                const imageActions = doc.createElement("div");
                imageActions.dataset["raurusImageActions"] = "";

                const replaceImage = doc.createElement("button");
                replaceImage.type = "button";
                replaceImage.dataset["raurusImageReplace"] = "";
                replaceImage.textContent = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_REPLACE
                );
                replaceImage.title = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_REPLACE_TITLE
                );
                replaceImage.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_REPLACE)
                );

                const removeImage = doc.createElement("button");
                removeImage.type = "button";
                removeImage.dataset["raurusImageRemove"] = "";
                removeImage.append(createIcon(doc, ICON_NAME_ENUM.TRASH, 12));
                removeImage.title = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_REMOVE
                );
                removeImage.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_REMOVE)
                );
                removeImage.hidden = true;

                imageActions.append(replaceImage, removeImage);
                frame.append(preview, empty, imageActions);

                const altInput = doc.createElement("input");
                altInput.type = "text";
                altInput.dataset["raurusImageAlt"] = "";
                altInput.value = initial.alt;
                altInput.placeholder = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_ALT_PLACEHOLDER
                );

                const fileInput = doc.createElement("input");
                fileInput.type = "file";
                fileInput.accept = "image/*";
                fileInput.dataset["raurusImageInput"] = "";
                fileInput.hidden = true;
                fileInput.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_IMPORT_ARIA)
                );

                let currentUrl = initial.url;

                const commitImage = (url: string, alt: string) => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    commitPlaceholder(formId, {
                        placeholder_id: formId,
                        type: PLACEHOLDER_TYPE_ENUM.IMAGE,
                        url,
                        alt,
                    });
                };

                altInput.addEventListener("input", () => {
                    commitImage(currentUrl, altInput.value);
                });

                replaceImage.addEventListener("click", () => {
                    fileInput.click();
                });

                const importFile = async (file: File) => {
                    setLocalStatus(DRAWER_STATUS_ENUM.SAVING);

                    try {
                        const url = await part.api.resolveImage(file);

                        if (part.store.get().selected[0] !== formId) {
                            setLocalStatus(DRAWER_STATUS_ENUM.IDLE);

                            return;
                        }

                        if (url.length === 0) {
                            throw new Error(
                                t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_NO_URL)
                            );
                        }

                        currentUrl = url;
                        commitImage(url, altInput.value);
                        setLocalStatus(DRAWER_STATUS_ENUM.IDLE);
                    } catch (error: unknown) {
                        setLocalStatus(
                            DRAWER_STATUS_ENUM.ERROR,
                            error instanceof Error && error.message.length > 0
                                ? error.message
                                : t(
                                      RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_UPLOAD_FAILED
                                  )
                        );
                    }
                };

                fileInput.addEventListener("change", () => {
                    const file = fileInput.files?.[0];
                    fileInput.value = "";

                    if (file !== undefined) {
                        void importFile(file);
                    }
                });

                removeImage.addEventListener("click", () => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    currentUrl = "";
                    commitImage("", altInput.value);
                    fileInput.value = "";
                });

                root.append(
                    frame,
                    createField(
                        doc,
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_FORM_ALT_TEXT),
                        altInput,
                        ICON_NAME_ENUM.TEXT
                    ),
                    fileInput
                );

                const sync = (data: Data) => {
                    if (data.type !== PLACEHOLDER_TYPE_ENUM.IMAGE) {
                        return;
                    }

                    currentUrl = data.url;

                    if (altInput.value !== data.alt) {
                        altInput.value = data.alt;
                    }

                    preview.alt =
                        data.alt.length > 0
                            ? data.alt
                            : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_PREVIEW);
                    const hasImage = data.url.length > 0;

                    if (hasImage) {
                        if (preview.getAttribute("src") !== data.url) {
                            preview.setAttribute("src", data.url);
                        }
                    } else {
                        preview.removeAttribute("src");
                    }

                    preview.hidden = !hasImage;
                    empty.hidden = hasImage;
                    removeImage.hidden = !hasImage;
                    frame.dataset["raurusImageState"] = hasImage
                        ? "filled"
                        : "empty";

                    const replaceLabel = hasImage
                        ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_REPLACE)
                        : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_IMPORT);

                    const replaceTitle = hasImage
                        ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_REPLACE_TITLE)
                        : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_IMAGE_IMPORT_TITLE);

                    replaceImage.textContent = replaceLabel;
                    replaceImage.title = replaceTitle;
                    replaceImage.setAttribute("aria-label", replaceLabel);
                };

                sync(initial);

                return { root, sync };
            };

            let renderedId: string | null | undefined;
            let renderedType: Data["type"] | null | undefined;
            let form: FormController | null = null;
            let lastTranslator: RaurusTranslator | null = null;

            const syncCopy = () => {
                const draggable = mode === DRAWER_MODE_ENUM.DRAGGABLE;

                el.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LABEL)
                );
                close.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_EXIT_EDIT_MODE)
                );
                close.title = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_EXIT_EDIT_MODE_TITLE
                );
                menuToggle.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_OPTIONS)
                );
                menuToggle.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_OPTIONS);
                menu.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_OPTIONS)
                );
                positionLabel.textContent = draggable
                    ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_DRAGGABLE)
                    : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_AUTO);
                positionToggle.title = draggable
                    ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_UNPIN)
                    : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_PIN);
                positionToggle.setAttribute(
                    "aria-label",
                    draggable
                        ? t(
                              RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_DRAGGABLE_ARIA
                          )
                        : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_POSITION_AUTO_ARIA)
                );
                dashboardLink.title = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_DASHBOARD_TITLE
                );
                dashboardLink.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_DASHBOARD_ARIA)
                );
                dashboardLabel.textContent = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_DASHBOARD_OPEN
                );
                handle.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_MOVE)
                );
                handle.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_DRAG_TO_MOVE);
                nav.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_LABEL)
                );
                prev.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_PREVIOUS)
                );
                prev.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_PREVIOUS);
                nextButton.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_NEXT)
                );
                nextButton.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_NEXT);
                resize.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_RESIZE)
                );
                resize.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_DRAG_TO_RESIZE);
                logoutLabel.textContent = confirmingLogout
                    ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT_CONFIRM)
                    : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT);
                logoutButton.title = confirmingLogout
                    ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT_CONFIRM_TITLE)
                    : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT);
                logoutButton.setAttribute(
                    "aria-label",
                    confirmingLogout
                        ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT_CONFIRM_ARIA)
                        : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT)
                );
            };

            const render = (id: string | null, data: Data | undefined) => {
                const nextType = data?.type ?? null;

                if (id === renderedId && nextType === renderedType) {
                    if (
                        !committing &&
                        id !== null &&
                        data !== undefined &&
                        form !== null
                    ) {
                        form.sync(data);
                    }

                    return;
                }

                renderedId = id;
                renderedType = nextType;
                form = null;
                applyStatus();
                body.replaceChildren();

                if (id === null) {
                    setHeader(
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_EMPTY_SELECT),
                        "",
                        null
                    );
                    const emptyState = doc.createElement("div");
                    emptyState.dataset["raurusDrawerEmptyState"] = "";
                    emptyState.append(
                        createIcon(doc, ICON_NAME_ENUM.CURSOR, 18)
                    );
                    const empty = doc.createElement("p");
                    empty.dataset["raurusDrawerEmpty"] = "";
                    empty.textContent = t(
                        RAURUS_MESSAGE_KEY_ENUM.DRAWER_EMPTY_SELECT_HINT
                    );
                    emptyState.append(empty);
                    body.append(emptyState);

                    return;
                }

                if (data === undefined) {
                    setHeader(
                        id,
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_TYPE_UNAVAILABLE),
                        null
                    );
                    const emptyState = doc.createElement("div");
                    emptyState.dataset["raurusDrawerEmptyState"] = "";
                    emptyState.append(
                        createIcon(doc, ICON_NAME_ENUM.ALERT, 18)
                    );
                    const empty = doc.createElement("p");
                    empty.dataset["raurusDrawerEmpty"] = "";
                    empty.textContent = t(
                        RAURUS_MESSAGE_KEY_ENUM.DRAWER_EMPTY_NO_DATA
                    );
                    emptyState.append(empty);
                    body.append(emptyState);

                    return;
                }

                setHeader(id, data.type, data.type);

                if (data.type === PLACEHOLDER_TYPE_ENUM.TEXT) {
                    form = buildTextForm(id, data);
                } else if (data.type === PLACEHOLDER_TYPE_ENUM.LINK) {
                    form = buildLinkForm(id, data);
                } else {
                    form = buildImageForm(id, data);
                }

                body.append(form.root);
                form.sync(data);
                applyStatus();
            };

            const sync = () => {
                const state = part.store.get();
                const { hasAdminSurface } = state;

                if (lastTranslator === null) {
                    lastTranslator = state.translator;
                    syncCopy();
                }

                if (lastTranslator !== state.translator) {
                    lastTranslator = state.translator;
                    renderedId = undefined;
                    renderedType = undefined;
                    form = null;
                    syncCopy();
                }

                if (dashboardLink.hidden === hasAdminSurface) {
                    dashboardLink.hidden = !hasAdminSurface;
                }

                if (logoutForm.hidden === hasAdminSurface) {
                    logoutForm.hidden = !hasAdminSurface;
                }

                if (hint.textContent !== state.drawerHint) {
                    hint.textContent = state.drawerHint;
                }

                hint.hidden = state.selected.length === 0;

                if (!state.editMode) {
                    lastPositionedId = undefined;
                    resetLogoutConfirmation();

                    if (!hasAdminSurface) {
                        setMenuOpen(false);
                    }

                    if (localStatus !== DRAWER_STATUS_ENUM.IDLE) {
                        if (localResetTimer !== undefined) {
                            clearTimeout(localResetTimer);
                            localResetTimer = undefined;
                        }

                        localStatus = DRAWER_STATUS_ENUM.IDLE;
                        localMessage = null;
                    }

                    return;
                }

                if (
                    localStatus === DRAWER_STATUS_ENUM.ERROR &&
                    state.saveStatus === SAVE_STATUS_ENUM.SAVING
                ) {
                    localStatus = DRAWER_STATUS_ENUM.IDLE;
                    localMessage = null;
                }

                const href = part.api.getDashboardUrl();

                if (dashboardLink.getAttribute("href") !== href) {
                    dashboardLink.setAttribute("href", href);
                }

                const logoutAction = `${href.replace(/\/+$/u, "")}/logout`;

                if (logoutForm.getAttribute("action") !== logoutAction) {
                    logoutForm.setAttribute("action", logoutAction);
                }

                const id = state.selected[0] ?? null;
                const ids = part.api.getPlaceholderIds();
                nav.hidden = ids.length === 0;
                prev.disabled = ids.length === 0;
                nextButton.disabled = ids.length === 0;
                const index = id === null ? -1 : ids.indexOf(id);
                position.textContent =
                    index === -1
                        ? t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_SELECT, {
                              count: ids.length,
                          })
                        : t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_POSITION, {
                              count: ids.length,
                              index: index + 1,
                          });
                const data = id === null ? undefined : part.api.getById(id);
                render(id, data);
                const selectedChanged = id !== lastPositionedId;
                lastPositionedId = id;
                updatePosition(id, selectedChanged);
                applyStatus();
            };

            let confirmingLogout = false;

            const resetLogoutConfirmation = () => {
                if (!confirmingLogout) {
                    return;
                }

                confirmingLogout = false;
                logoutLabel.textContent = t(
                    RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT
                );
                logoutButton.title = t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT);
                logoutButton.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT)
                );
                delete logoutButton.dataset["raurusLogoutConfirm"];
            };

            const setMenuOpen = (open: boolean, focusToggle = false) => {
                if (!open) {
                    resetLogoutConfirmation();
                }

                menu.hidden = !open;
                menuToggle.setAttribute("aria-expanded", String(open));

                if (!open && focusToggle) {
                    menuToggle.focus();
                }
            };

            const onDocPointerDown = (event: PointerEvent) => {
                if (
                    menu.hasAttribute("hidden") ||
                    !(event.target instanceof Node) ||
                    menuWrap.contains(event.target)
                ) {
                    return;
                }

                setMenuOpen(false);
            };

            const onMenuKeyDown = (event: KeyboardEvent) => {
                if (event.key === "Escape" && !menu.hasAttribute("hidden")) {
                    event.preventDefault();
                    setMenuOpen(false, true);
                }
            };

            menuToggle.addEventListener("click", () => {
                setMenuOpen(menu.hasAttribute("hidden"));
            });

            positionToggle.addEventListener("click", () => {
                applyMode(
                    mode === DRAWER_MODE_ENUM.AUTO
                        ? DRAWER_MODE_ENUM.DRAGGABLE
                        : DRAWER_MODE_ENUM.AUTO
                );
                setMenuOpen(false, true);
                sync();
            });

            dashboardLink.addEventListener("click", () => {
                setMenuOpen(false);
            });

            logoutButton.addEventListener("click", (event) => {
                if (!confirmingLogout) {
                    event.preventDefault();
                    confirmingLogout = true;
                    logoutLabel.textContent = t(
                        RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT_CONFIRM
                    );
                    logoutButton.title = t(
                        RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT_CONFIRM_TITLE
                    );
                    logoutButton.setAttribute(
                        "aria-label",
                        t(RAURUS_MESSAGE_KEY_ENUM.DRAWER_LOGOUT_CONFIRM_ARIA)
                    );
                    logoutButton.dataset["raurusLogoutConfirm"] = "";

                    return;
                }

                setMenuOpen(false);
            });

            doc.addEventListener("pointerdown", onDocPointerDown);
            doc.addEventListener("keydown", onMenuKeyDown);

            const stepPlaceholder = (direction: -1 | 1) => {
                const ids = part.api.getPlaceholderIds();

                if (ids.length === 0) {
                    return;
                }

                const selectedId = part.api.getSelectedId();

                const index =
                    selectedId === null ? -1 : ids.indexOf(selectedId);

                let nextIndex = (index + direction + ids.length) % ids.length;

                if (index === -1) {
                    nextIndex = direction === 1 ? 0 : ids.length - 1;
                }

                const target = ids[nextIndex];

                if (target !== undefined) {
                    part.api.select(target);
                }
            };

            prev.addEventListener("click", () => {
                stepPlaceholder(-1);
            });
            nextButton.addEventListener("click", () => {
                stepPlaceholder(1);
            });

            const onViewportChange = () => {
                const state = part.store.get();

                if (!state.editMode) {
                    return;
                }

                updatePosition(state.selected[0] ?? null, false);
            };

            const unsubscribeStore = part.store.subscribe(sync);

            const unsubscribePlaceholders = part.api.subscribePlaceholders(
                () => {
                    sync();
                }
            );

            if (view) {
                view.addEventListener("resize", onViewportChange);
                view.addEventListener("scroll", onViewportChange, true);
            }

            sync();

            return () => {
                cancelDrag?.();
                cancelResize?.();

                if (localResetTimer !== undefined) {
                    clearTimeout(localResetTimer);
                    localResetTimer = undefined;
                }

                unsubscribeStore();
                unsubscribePlaceholders();
                doc.removeEventListener("pointerdown", onDocPointerDown);
                doc.removeEventListener("keydown", onMenuKeyDown);

                if (view) {
                    view.removeEventListener("resize", onViewportChange);
                    view.removeEventListener("scroll", onViewportChange, true);
                }
            };
        },
    });
