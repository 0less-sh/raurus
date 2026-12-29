import type { SlotFactory } from "@ui-sdk/core";

import type { RaurusApi, RaurusState } from "../types";

export const createRootSlot = (slot: SlotFactory<RaurusState, RaurusApi>) =>
    slot({
        bind: (_el, part) => {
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
                document.removeEventListener("mousedown", handleMouseDown);
            };
        },
    });
