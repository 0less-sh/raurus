import {
    RAURUS_MESSAGE_KEY_ENUM,
    translateRaurusMessage,
} from "@raurus/shared";
import type { RaurusMessageKey } from "@raurus/shared";
import type { SlotFactory } from "@ui-sdk/core";

import { ICON_NAME_ENUM, createIcon } from "../icons";
import type { RaurusApi, RaurusState } from "../types";

export const createLauncherSlot = (slot: SlotFactory<RaurusState, RaurusApi>) =>
    slot({
        present: (state) => state.canEdit && !state.editMode,
        attrs: (state) => ({
            "data-raurus-launcher": "",
            "aria-label": translateRaurusMessage(
                state.translator,
                RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_CONTROLS
            ),
        }),
        bind: (el, part) => {
            const doc = el.ownerDocument;

            const t = (key: RaurusMessageKey) =>
                translateRaurusMessage(part.store.get().translator, key);

            const status = doc.createElement("span");
            status.dataset["raurusLauncherStatus"] = "";
            status.setAttribute("role", "status");
            status.hidden = true;
            const button = doc.createElement("button");
            button.type = "button";
            button.dataset["raurusLauncherButton"] = "";

            const buttonLabel = doc.createTextNode(
                t(RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE)
            );

            button.append(
                createIcon(doc, ICON_NAME_ENUM.PENCIL, 14),
                buttonLabel
            );
            button.setAttribute(
                "aria-label",
                t(RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE)
            );
            button.title = t(RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE);
            button.addEventListener("click", (event) => {
                part.api.setEditMode(true, event);
            });
            el.replaceChildren(status, button);

            const sync = () => {
                const state = part.store.get();
                const editLabel = t(RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE);
                el.setAttribute(
                    "aria-label",
                    t(RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_CONTROLS)
                );
                buttonLabel.textContent = editLabel;
                button.setAttribute("aria-label", editLabel);
                button.title = editLabel;
                const show = state.hasUnpublishedDraft;
                status.textContent = show
                    ? t(RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_DRAFT_SAVED)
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
