import type { SlotFactory } from "@ui-sdk/core";

import { createIcon } from "../icons";
import type { RaurusApi, RaurusState } from "../types";

export const createLauncherSlot = (slot: SlotFactory<RaurusState, RaurusApi>) =>
    slot({
        present: (state) => state.canEdit && !state.editMode,
        attrs: () => ({
            "data-raurus-launcher": "",
            "aria-label": "Raurus editing controls",
        }),
        bind: (el, part) => {
            const doc = el.ownerDocument;
            const button = doc.createElement("button");
            button.type = "button";
            button.dataset["raurusLauncherButton"] = "";
            button.append(createIcon(doc, "pencil", 14), "Edit page");
            button.setAttribute("aria-label", "Edit page");
            button.title = "Edit page";
            button.addEventListener("click", (event) => {
                part.api.setEditMode(true, event);
            });
            el.replaceChildren(button);
        },
    });
