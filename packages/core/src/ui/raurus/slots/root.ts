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

            document.addEventListener("mousedown", handleMouseDown);

            return () => {
                view?.removeEventListener("storage", handleStorageTheme);
                document.removeEventListener("mousedown", handleMouseDown);
            };
        },
    });
