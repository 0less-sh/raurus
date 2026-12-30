import { position } from "@ui-sdk/core";
import type { PositionOptions, SlotFactory } from "@ui-sdk/core";

import type { RaurusApi, RaurusState } from "../types";

const tooltipTargetId = (state: RaurusState) => {
    if (!state.editMode) {
        return null;
    }

    return state.hoveredId ?? state.editing ?? state.selected[0] ?? null;
};

export const createIdTooltipSlot = (
    slot: SlotFactory<RaurusState, RaurusApi>
) =>
    slot({
        present: (state) => tooltipTargetId(state) !== null,
        attrs: () => ({ "aria-hidden": "true" }),
        bind: (el, part) => {
            let shownId: string | null = null;

            const options: PositionOptions = {
                side: "top",
                align: "start",
                sideOffset: 0,
            };

            const stop = position(
                () => {
                    const id = tooltipTargetId(part.store.get());

                    return id === null ? null : part.api.elementOf(id);
                },
                el,
                options
            );

            const sync = () => {
                const id = tooltipTargetId(part.store.get());
                el.textContent = id ?? "";

                if (id === shownId) {
                    stop.follow();
                } else {
                    shownId = id;
                    stop.place();
                }
            };

            const unsubscribe = part.store.subscribe(sync);
            sync();

            return () => {
                unsubscribe();
                stop();
            };
        },
    });
