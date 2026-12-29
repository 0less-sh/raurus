import type { SlotFactory } from "@ui-sdk/core";

import { ICON_NAME_ENUM, createIcon } from "../icons";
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
            const status = doc.createElement("span");
            status.dataset["raurusLauncherStatus"] = "";
            status.setAttribute("role", "status");
            status.hidden = true;
            const button = doc.createElement("button");
            button.type = "button";
            button.dataset["raurusLauncherButton"] = "";
            button.append(
                createIcon(doc, ICON_NAME_ENUM.PENCIL, 14),
                "Edit page"
            );
            button.setAttribute("aria-label", "Edit page");
            button.title = "Edit page";
            button.addEventListener("click", (event) => {
                part.api.setEditMode(true, event);
            });
            el.replaceChildren(status, button);

            const sync = () => {
                const show = part.store.get().hasUnpublishedDraft;
                status.textContent = show
                    ? "Draft saved — publish to go live"
                    : "";
                status.hidden = !show;
            };

            const unsubscribe = part.store.subscribe(sync);
            sync();

            return () => {
                unsubscribe();
            };
        },
    });
