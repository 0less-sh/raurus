import type { SlotFactory } from "@ui-sdk/core";

import {
    applyDocumentTheme,
    isTheme,
    readStoredTheme,
    THEME_STORAGE_KEY,
} from "@/util/theme";

import type { RaurusApi, RaurusState } from "../types";

export const createRootSlot = (slot: SlotFactory<RaurusState, RaurusApi>) =>
    slot({
        bind: (el, part) => {
            const doc = el.ownerDocument;
            const view = doc.defaultView;
            const storedTheme = readStoredTheme(view);

            if (storedTheme !== null) {
                applyDocumentTheme(doc, storedTheme);
            }

            const handleStorageTheme = (event: StorageEvent) => {
                const nextTheme = event.newValue;

                if (event.key !== THEME_STORAGE_KEY || !isTheme(nextTheme)) {
                    return;
                }

                applyDocumentTheme(doc, nextTheme);
            };

            view?.addEventListener("storage", handleStorageTheme);

            const handleMouseDown = (event: MouseEvent) => {
                const { target } = event;

                if (
                    target instanceof Element &&
                    target.closest("[data-raurus-id], [data-raurus-drawer]")
                ) {
                    return;
                }

                part.api.deselect(event);
            };

            let exiting = false;

            const handleKeyDown = (event: KeyboardEvent) => {
                if (
                    event.key !== "Escape" ||
                    event.defaultPrevented ||
                    event.isComposing ||
                    exiting ||
                    !part.store.get().editMode ||
                    el.querySelector(
                        "[data-raurus-drawer-menu]:not([hidden])"
                    ) !== null
                ) {
                    return;
                }

                event.preventDefault();
                exiting = true;
                void part.api
                    .exitEditMode()
                    .catch(() => false)
                    .finally(() => {
                        exiting = false;
                    });
            };

            document.addEventListener("mousedown", handleMouseDown);
            document.addEventListener("keydown", handleKeyDown);

            return () => {
                view?.removeEventListener("storage", handleStorageTheme);
                document.removeEventListener("mousedown", handleMouseDown);
                document.removeEventListener("keydown", handleKeyDown);
            };
        },
    });
