import type { SlotFactory } from "@ui-sdk/core";

import type { Data } from "@/placeholders";

import { DEFAULT_DRAWER_HINT } from "../constants";
import { createIcon } from "../icons";
import type { RaurusIconName } from "../icons";
import type { RaurusApi, RaurusState } from "../types";
import {
    DRAWER_DEFAULT_HEIGHT,
    DRAWER_DEFAULT_WIDTH,
    DRAWER_GAP,
    DRAWER_MARGIN,
    DRAWER_MIN_HEIGHT,
    DRAWER_MIN_WIDTH,
    DRAWER_MODE_STORAGE_KEY,
    DRAWER_POSITION_STORAGE_KEY,
    DRAWER_SIZE_STORAGE_KEY,
} from "./constants";
import type {
    DrawerMode,
    DrawerSide,
    DrawerStatus,
    FormatTag,
} from "./constants";

type TextData = Extract<Data, { type: "text" }>;
type LinkData = Extract<Data, { type: "link" }>;
type ImageData = Extract<Data, { type: "image" }>;

interface DrawerPosition {
    left: number;
    top: number;
}

interface DrawerSize {
    width: number;
    height: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const readStoredValue = (view: Window | null, key: string): unknown => {
    if (view === null) {
        return null;
    }
    try {
        const stored = view.localStorage.getItem(key);
        return stored === null ? null : (JSON.parse(stored) as unknown);
    } catch {
        return null;
    }
};

const writeStoredValue = (view: Window | null, key: string, value: unknown) => {
    if (view === null) {
        return;
    }
    try {
        view.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Storage can be unavailable in private or restricted contexts.
    }
};

const removeStoredValue = (view: Window | null, key: string) => {
    if (view === null) {
        return;
    }
    try {
        view.localStorage.removeItem(key);
    } catch {
        // Storage can be unavailable in private or restricted contexts.
    }
};

const readStoredDrawerMode = (view: Window | null): DrawerMode => {
    if (view === null) {
        return "auto";
    }
    try {
        const stored = view.localStorage.getItem(DRAWER_MODE_STORAGE_KEY);
        return stored === "draggable" || stored === "current"
            ? "draggable"
            : "auto";
    } catch {
        return "auto";
    }
};

const writeStoredDrawerMode = (view: Window | null, mode: DrawerMode) => {
    if (view === null) {
        return;
    }
    try {
        view.localStorage.setItem(DRAWER_MODE_STORAGE_KEY, mode);
    } catch {
        // Storage can be unavailable in private or restricted contexts.
    }
};

const readStoredDrawerPosition = (
    view: Window | null
): DrawerPosition | null => {
    const stored = readStoredValue(view, DRAWER_POSITION_STORAGE_KEY);
    if (!isRecord(stored)) {
        return null;
    }
    const { left, top } = stored;
    if (
        typeof left !== "number" ||
        !Number.isFinite(left) ||
        typeof top !== "number" ||
        !Number.isFinite(top)
    ) {
        return null;
    }
    return { left, top };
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

const readStoredDrawerSize = (view: Window | null): DrawerSize | null => {
    const stored = readStoredValue(view, DRAWER_SIZE_STORAGE_KEY);
    if (!isRecord(stored)) {
        return null;
    }
    const { height, width } = stored;
    if (
        typeof width !== "number" ||
        !Number.isFinite(width) ||
        width <= 0 ||
        typeof height !== "number" ||
        !Number.isFinite(height) ||
        height <= 0
    ) {
        return null;
    }
    return { width, height };
};

const writeStoredDrawerSize = (view: Window | null, size: DrawerSize) => {
    writeStoredValue(view, DRAWER_SIZE_STORAGE_KEY, size);
};

const createLogo = (doc: Document): SVGSVGElement => {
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

const clamp = (value: number, min: number, max: number): number =>
    Math.min(Math.max(value, min), max);

interface FormController {
    root: HTMLElement;
    sync: (data: Data) => void;
}

const drawerSide = (
    target: HTMLElement | undefined,
    view: Window | null
): DrawerSide => {
    if (target === undefined || view === null) {
        return "bottom";
    }

    const rect = target.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const candidates: readonly (readonly [DrawerSide, number])[] = [
        ["top", centerY],
        ["right", view.innerWidth - centerX],
        ["bottom", view.innerHeight - centerY],
        ["left", centerX],
    ];

    let nearest: DrawerSide = "top";
    let distance = Number.POSITIVE_INFINITY;

    for (const [edge, currentDistance] of candidates) {
        if (currentDistance < distance) {
            distance = currentDistance;
            nearest = edge;
        }
    }

    if (nearest === "top") {
        return "bottom";
    }
    if (nearest === "bottom") {
        return "top";
    }
    if (nearest === "left") {
        return "right";
    }

    return "left";
};

const typeIcon = (type: Data["type"] | null): RaurusIconName => {
    if (type === "image") {
        return "image";
    }
    if (type === "link") {
        return "link";
    }
    if (type === "text") {
        return "text";
    }
    return "cursor";
};

const createField = (
    doc: Document,
    labelText: string,
    control: HTMLElement,
    icon?: RaurusIconName
): HTMLLabelElement => {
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
        attrs: () => ({
            "aria-label": "Raurus editor",
            "data-raurus-drawer": "",
        }),
        bind: (el, part) => {
            const doc = el.ownerDocument;
            const view = doc.defaultView;

            const header = doc.createElement("header");
            header.dataset["raurusDrawerHeader"] = "";

            const close = doc.createElement("button");
            close.type = "button";
            close.dataset["raurusDrawerClose"] = "";
            close.append(createIcon(doc, "close", 13));
            close.setAttribute("aria-label", "Exit edit mode");
            close.title = "Exit edit mode (saves draft changes)";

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
            menuToggle.setAttribute("aria-label", "Drawer options");
            menuToggle.title = "Drawer options";
            menuToggle.append(createIcon(doc, "more", 14));

            const menu = doc.createElement("div");
            menu.dataset["raurusDrawerMenu"] = "";
            menu.setAttribute("role", "menu");
            menu.setAttribute("aria-label", "Drawer options");
            menu.hidden = true;

            const positionToggle = doc.createElement("button");
            positionToggle.type = "button";
            positionToggle.dataset["raurusDrawerPositionToggle"] = "";
            positionToggle.setAttribute("role", "menuitem");
            positionToggle.setAttribute("aria-label", "Position mode: Auto");
            positionToggle.title = "Switch to draggable position";
            const positionLabel = doc.createElement("span");
            positionLabel.dataset["raurusDrawerMenuLabel"] = "";
            positionLabel.textContent = "Position: Auto";
            positionToggle.append(createIcon(doc, "pin", 13), positionLabel);

            const dashboardLink = doc.createElement("a");
            dashboardLink.dataset["raurusDrawerDashboard"] = "";
            dashboardLink.setAttribute("role", "menuitem");
            dashboardLink.target = "_blank";
            dashboardLink.rel = "noopener noreferrer";
            dashboardLink.title = "Dashboard (opens in a new tab)";
            dashboardLink.setAttribute(
                "aria-label",
                "Go to dashboard (opens in a new tab)"
            );
            const dashboardLabel = doc.createElement("span");
            dashboardLabel.dataset["raurusDrawerMenuLabel"] = "";
            dashboardLabel.textContent = "Open dashboard";
            dashboardLink.append(createLogo(doc), dashboardLabel);

            const logoutForm = doc.createElement("form");
            logoutForm.dataset["raurusDrawerLogoutForm"] = "";
            logoutForm.method = "post";
            const logoutButton = doc.createElement("button");
            logoutButton.type = "submit";
            logoutButton.dataset["raurusDrawerLogout"] = "";
            logoutButton.setAttribute("role", "menuitem");
            logoutButton.title = "Log out";
            logoutButton.setAttribute("aria-label", "Log out");
            const logoutLabel = doc.createElement("span");
            logoutLabel.dataset["raurusDrawerMenuLabel"] = "";
            logoutLabel.textContent = "Log out";
            logoutButton.append(createIcon(doc, "logout", 13), logoutLabel);
            logoutForm.append(logoutButton);

            menu.append(positionToggle, dashboardLink, logoutForm);
            menuWrap.append(menuToggle, menu);

            const handle = doc.createElement("button");
            handle.type = "button";
            handle.dataset["raurusDrawerHandle"] = "";
            handle.setAttribute("aria-label", "Move editor");
            handle.title = "Drag to move";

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
            nav.setAttribute("aria-label", "Editable elements");
            const prev = doc.createElement("button");
            prev.type = "button";
            prev.dataset["raurusDrawerPrev"] = "";
            prev.append(createIcon(doc, "chevronLeft", 13));
            prev.setAttribute("aria-label", "Previous editable element");
            prev.title = "Previous editable element";
            const nextButton = doc.createElement("button");
            nextButton.type = "button";
            nextButton.dataset["raurusDrawerNext"] = "";
            nextButton.append(createIcon(doc, "chevronRight", 13));
            nextButton.setAttribute("aria-label", "Next editable element");
            nextButton.title = "Next editable element";
            const position = doc.createElement("span");
            position.dataset["raurusDrawerPosition"] = "";
            position.setAttribute("role", "status");
            nav.append(prev, position, nextButton);

            const body = doc.createElement("div");
            body.dataset["raurusDrawerBody"] = "";

            const hint = doc.createElement("p");
            hint.dataset["raurusDrawerHint"] = "";
            hint.textContent = DEFAULT_DRAWER_HINT;

            const footer = doc.createElement("footer");
            footer.dataset["raurusDrawerFooter"] = "";
            footer.hidden = true;
            const status = doc.createElement("span");
            status.dataset["raurusSaveStatus"] = "idle";
            status.setAttribute("role", "status");
            status.setAttribute("aria-live", "polite");
            status.hidden = true;
            const publish = doc.createElement("button");
            publish.type = "button";
            publish.dataset["raurusPublish"] = "";
            publish.append(createIcon(doc, "publish", 12), "Publish");
            publish.title = "Publish this page";
            footer.append(status, publish);

            const resize = doc.createElement("button");
            resize.type = "button";
            resize.dataset["raurusDrawerResize"] = "";
            resize.setAttribute("aria-label", "Resize editor");
            resize.title = "Drag to resize";
            resize.append(createIcon(doc, "resize", 11));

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
                const draggable = mode === "draggable";
                handle.hidden = !draggable;
                positionLabel.textContent = draggable
                    ? "Position: Draggable"
                    : "Position: Auto";
                positionToggle.title = draggable
                    ? "Switch to automatic position"
                    : "Switch to draggable position";
                positionToggle.setAttribute(
                    "aria-label",
                    draggable
                        ? "Position mode: Draggable. Switch to automatic position"
                        : "Position mode: Auto. Switch to draggable position"
                );
                cancelDrag?.();
                cancelResize?.();
                delete el.dataset["raurusDragged"];
                delete el.dataset["raurusDragging"];
                delete el.dataset["raurusResizing"];
                delete el.dataset["raurusSide"];
                clearInlinePosition();
                lastPositionedId = undefined;
                if (mode === "auto") {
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

            const computeAutoPlacement = (
                targetRect: DOMRect | null
            ): DrawerPlacement => {
                if (view === null) {
                    return {
                        left: DRAWER_MARGIN,
                        top: DRAWER_MARGIN,
                        side: "bottom",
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
                    side: "bottom",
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
                        side: "right",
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
                        side: "bottom",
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
                        side: "left",
                        space: targetRect.left - DRAWER_GAP - DRAWER_MARGIN,
                        needed: width,
                        left: targetRect.left - DRAWER_GAP - width,
                        top: centeredTop,
                    },
                    {
                        side: "top",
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
                const scoreOf = (candidate: DrawerCandidate): number =>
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
                            if (placement.side === "bottom") {
                                block = "start";
                            } else if (placement.side === "top") {
                                block = "end";
                            }
                            let inline: ScrollLogicalPosition = "nearest";
                            if (placement.side === "right") {
                                inline = "start";
                            } else if (placement.side === "left") {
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
                if (mode === "auto") {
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

            if (mode === "draggable") {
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
                if (mode !== "draggable") {
                    applyMode("draggable");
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
                } catch {
                    // Synthetic pointer events have no active pointer to capture.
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
                if (mode !== "draggable") {
                    applyMode("draggable");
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
                } catch {
                    // Synthetic pointer events have no active pointer to capture.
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

            let localStatus: DrawerStatus = "idle";
            let localMessage: string | null = null;
            let localResetTimer: ReturnType<typeof setTimeout> | undefined;
            let saving = false;
            let committing = false;

            const applyStatus = () => {
                const state = part.store.get();
                const kind =
                    localStatus === "idle" ? state.saveStatus : localStatus;
                const { publishable } = state;
                let text = "";
                if (kind === "saving") {
                    text = "Saving…";
                } else if (kind === "saved") {
                    text = "Draft saved";
                } else if (kind === "published") {
                    text = "Published";
                } else if (kind === "unchanged") {
                    text = "Nothing to publish yet";
                } else if (kind === "error") {
                    text = localMessage ?? "Save failed. Try again.";
                } else if (!publishable) {
                    text = "Nothing to publish yet";
                }
                status.textContent = text;
                status.dataset["raurusSaveStatus"] = kind;
                status.hidden = text.length === 0;
                if (kind === "error") {
                    status.title = text;
                } else {
                    status.removeAttribute("title");
                }
                publish.hidden = !part.api.canPublish();
                publish.disabled = saving || !publishable;
                publish.title = publishable
                    ? "Publish draft changes to the live page"
                    : "Nothing to publish yet";
                publish.setAttribute(
                    "aria-label",
                    publishable ? "Publish" : "Publish — nothing to publish yet"
                );
                footer.hidden =
                    form === null || (publish.hidden && status.hidden);
            };

            const setLocalStatus = (
                kind: DrawerStatus,
                message?: string
            ): void => {
                if (localResetTimer !== undefined) {
                    clearTimeout(localResetTimer);
                    localResetTimer = undefined;
                }
                localStatus = kind;
                localMessage =
                    kind === "error"
                        ? (message ?? "Save failed. Try again.")
                        : null;
                applyStatus();
                if (
                    kind === "saved" ||
                    kind === "published" ||
                    kind === "unchanged"
                ) {
                    localResetTimer = setTimeout(() => {
                        localResetTimer = undefined;
                        localStatus = "idle";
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
                setLocalStatus("saving");
                void (async () => {
                    try {
                        const didPublish = await part.api.requestPublish();
                        saving = false;
                        setLocalStatus(didPublish ? "published" : "unchanged");
                    } catch (error: unknown) {
                        saving = false;
                        setLocalStatus(
                            "error",
                            error instanceof Error && error.message.length > 0
                                ? error.message
                                : "Publish failed. Try again."
                        );
                    }
                })();
            });

            close.addEventListener("click", (event) => {
                if (saving) {
                    return;
                }
                saving = true;
                setLocalStatus("saving");
                void (async () => {
                    try {
                        const exited = await part.api.exitEditMode(event);
                        saving = false;
                        setLocalStatus(exited ? "saved" : "idle");
                    } catch (error: unknown) {
                        saving = false;
                        setLocalStatus(
                            "error",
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

            const syncForm = (id: string, data: Data): void => {
                if (
                    renderedId === id &&
                    renderedType === data.type &&
                    form !== null
                ) {
                    form.sync(data);
                }
            };

            const commitPlaceholder = (id: string, data: Data): void => {
                committing = true;
                try {
                    part.api.upsertPlaceholder(id, data, "drawer");
                } finally {
                    committing = false;
                }
                const committed = part.api.getById(id);
                if (committed !== undefined) {
                    syncForm(id, committed);
                }
            };

            const buildTextForm = (
                formId: string,
                initial: TextData
            ): FormController => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = "text";

                const toolbar = doc.createElement("div");
                toolbar.dataset["raurusToolbar"] = "";

                const editor = doc.createElement("div");
                editor.dataset["raurusRichText"] = "";
                editor.setAttribute("contenteditable", "true");
                editor.setAttribute("role", "textbox");
                editor.setAttribute("aria-multiline", "true");
                editor.setAttribute("aria-label", "Text content");
                editor.innerHTML = initial.content;

                let committedContent = initial.content;
                const commit = () => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    committedContent = editor.innerHTML;
                    commitPlaceholder(formId, {
                        placeholder_id: formId,
                        type: "text",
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
                    ["strong", "bold", "B", "Bold"],
                    ["em", "italic", "I", "Italic"],
                    ["u", "underline", "U", "Underline"],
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
                        if (data.type !== "text") {
                            return;
                        }

                        if (editor.innerHTML === data.content) {
                            committedContent = data.content;
                            return;
                        }
                        // Do not reset a focused editor for a self-echo of its
                        // last commit; replacing innerHTML would move the caret.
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

            const buildLinkForm = (
                formId: string,
                initial: LinkData
            ): FormController => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = "link";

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
                        type: "link",
                        text: textInput.value,
                        link: linkInput.value,
                    });
                };

                textInput.addEventListener("input", commit);
                linkInput.addEventListener("input", commit);

                root.append(
                    createField(doc, "Text", textInput, "text"),
                    createField(doc, "Link", linkInput, "link")
                );

                return {
                    root,
                    sync: (data) => {
                        if (data.type !== "link") {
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

            const buildImageForm = (
                formId: string,
                initial: ImageData
            ): FormController => {
                const root = doc.createElement("div");
                root.dataset["raurusForm"] = "image";

                const frame = doc.createElement("div");
                frame.dataset["raurusImageFrame"] = "";

                const preview = doc.createElement("img");
                preview.dataset["raurusImagePreview"] = "";
                preview.alt = "Image preview";
                preview.hidden = true;

                const empty = doc.createElement("p");
                empty.dataset["raurusImageEmpty"] = "";
                empty.textContent = "No image selected.";

                const imageActions = doc.createElement("div");
                imageActions.dataset["raurusImageActions"] = "";

                const replaceImage = doc.createElement("button");
                replaceImage.type = "button";
                replaceImage.dataset["raurusImageReplace"] = "";
                replaceImage.textContent = "Replace image";
                replaceImage.title = "Replace image from your device";
                replaceImage.setAttribute("aria-label", "Replace image");

                const removeImage = doc.createElement("button");
                removeImage.type = "button";
                removeImage.dataset["raurusImageRemove"] = "";
                removeImage.append(createIcon(doc, "trash", 12));
                removeImage.title = "Remove image";
                removeImage.setAttribute("aria-label", "Remove image");
                removeImage.hidden = true;

                imageActions.append(replaceImage, removeImage);
                frame.append(preview, empty, imageActions);

                const altInput = doc.createElement("input");
                altInput.type = "text";
                altInput.dataset["raurusImageAlt"] = "";
                altInput.value = initial.alt;
                altInput.placeholder = "Describe the image";

                const fileInput = doc.createElement("input");
                fileInput.type = "file";
                fileInput.accept = "image/*";
                fileInput.dataset["raurusImageInput"] = "";
                fileInput.hidden = true;
                fileInput.setAttribute(
                    "aria-label",
                    "Import image from your device"
                );

                let currentUrl = initial.url;

                const commitImage = (url: string, alt: string) => {
                    if (part.store.get().selected[0] !== formId) {
                        return;
                    }

                    commitPlaceholder(formId, {
                        placeholder_id: formId,
                        type: "image",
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
                    setLocalStatus("saving");
                    try {
                        const url = await part.api.resolveImage(file);
                        if (part.store.get().selected[0] !== formId) {
                            setLocalStatus("idle");
                            return;
                        }
                        if (url.length === 0) {
                            throw new Error("Image upload returned no URL.");
                        }
                        currentUrl = url;
                        commitImage(url, altInput.value);
                        setLocalStatus("idle");
                    } catch (error: unknown) {
                        setLocalStatus(
                            "error",
                            error instanceof Error && error.message.length > 0
                                ? error.message
                                : "Image upload failed. Try again."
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
                    createField(doc, "Alt text", altInput, "text"),
                    fileInput
                );

                const sync = (data: Data) => {
                    if (data.type !== "image") {
                        return;
                    }

                    currentUrl = data.url;
                    if (altInput.value !== data.alt) {
                        altInput.value = data.alt;
                    }
                    preview.alt =
                        data.alt.length > 0 ? data.alt : "Image preview";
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
                        ? "Replace image"
                        : "Import image";
                    replaceImage.textContent = replaceLabel;
                    replaceImage.title = `${replaceLabel} from your device`;
                    replaceImage.setAttribute("aria-label", replaceLabel);
                };

                sync(initial);
                return { root, sync };
            };

            let renderedId: string | null | undefined;
            let renderedType: Data["type"] | null | undefined;
            let form: FormController | null = null;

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
                    setHeader("Select an editable element", "", null);
                    const emptyState = doc.createElement("div");
                    emptyState.dataset["raurusDrawerEmptyState"] = "";
                    emptyState.append(createIcon(doc, "cursor", 18));
                    const empty = doc.createElement("p");
                    empty.dataset["raurusDrawerEmpty"] = "";
                    empty.textContent =
                        "Click an editable element on the page to edit its content.";
                    emptyState.append(empty);
                    body.append(emptyState);
                    return;
                }

                if (data === undefined) {
                    setHeader(id, "unavailable", null);
                    const emptyState = doc.createElement("div");
                    emptyState.dataset["raurusDrawerEmptyState"] = "";
                    emptyState.append(createIcon(doc, "alert", 18));
                    const empty = doc.createElement("p");
                    empty.dataset["raurusDrawerEmpty"] = "";
                    empty.textContent = "This placeholder has no data yet.";
                    emptyState.append(empty);
                    body.append(emptyState);
                    return;
                }

                setHeader(id, data.type, data.type);

                if (data.type === "text") {
                    form = buildTextForm(id, data);
                } else if (data.type === "link") {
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
                    if (localStatus !== "idle") {
                        if (localResetTimer !== undefined) {
                            clearTimeout(localResetTimer);
                            localResetTimer = undefined;
                        }
                        localStatus = "idle";
                        localMessage = null;
                    }
                    return;
                }

                if (localStatus === "error" && state.saveStatus === "saving") {
                    localStatus = "idle";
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
                        ? `Select element · ${ids.length} total`
                        : `${index + 1} of ${ids.length}`;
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
                logoutLabel.textContent = "Log out";
                logoutButton.title = "Log out";
                logoutButton.setAttribute("aria-label", "Log out");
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
                applyMode(mode === "auto" ? "draggable" : "auto");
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
                    logoutLabel.textContent = "Confirm ?";
                    logoutButton.title = "Click again to log out";
                    logoutButton.setAttribute("aria-label", "Confirm log out");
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
