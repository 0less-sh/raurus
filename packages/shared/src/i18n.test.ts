// oxlint-disable vitest/max-expects -- unit tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import {
    createRaurusTranslator,
    getRaurusDashboardMessages,
    interpolateRaurusMessage,
    RAURUS_MESSAGES_EN,
    RAURUS_MESSAGE_KEY_ENUM,
    translateRaurusMessage,
} from "./i18n";

describe(createRaurusTranslator, () => {
    it("returns English fallbacks and supports interpolation", () => {
        const translator = createRaurusTranslator();

        expect(translator(RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE)).toBe(
            "Edit page"
        );
        expect(
            translator(RAURUS_MESSAGE_KEY_ENUM.DRAWER_NAV_POSITION, {
                count: 3,
                index: 2,
            })
        ).toBe("2 of 3");
        expect(interpolateRaurusMessage("{count} items", {})).toBe(
            "{count} items"
        );
    });

    it("merges overrides over fallbacks and tolerates failing lookups", () => {
        const translator = createRaurusTranslator({
            [RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE]: "Bearbeiten",
            [RAURUS_MESSAGE_KEY_ENUM.DRAWER_HINT_BROWSER]: "Lokal gespeichert.",
        });

        expect(translator(RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE)).toBe(
            "Bearbeiten"
        );
        expect(translator(RAURUS_MESSAGE_KEY_ENUM.DRAWER_HINT_BROWSER)).toBe(
            "Lokal gespeichert."
        );
        expect(translator(RAURUS_MESSAGE_KEY_ENUM.ADMIN_VIEW_SITE)).toBe(
            "View site"
        );

        const throwing = createRaurusTranslator(() => {
            throw new Error("missing bundle");
        });

        expect(throwing(RAURUS_MESSAGE_KEY_ENUM.ADMIN_VIEW_SITE)).toBe(
            "View site"
        );
    });

    it("falls back safely when an external translator returns the key or throws", () => {
        const returningKey = createRaurusTranslator((key) => key);

        const throwing = createRaurusTranslator(() => {
            throw new Error("boom");
        });

        expect(
            translateRaurusMessage(
                returningKey,
                RAURUS_MESSAGE_KEY_ENUM.ADMIN_VIEW_SITE
            )
        ).toBe(RAURUS_MESSAGES_EN[RAURUS_MESSAGE_KEY_ENUM.ADMIN_VIEW_SITE]);
        expect(
            translateRaurusMessage(
                throwing,
                RAURUS_MESSAGE_KEY_ENUM.DRAWER_STATUS_SAVING
            )
        ).toBe("Saving…");
    });

    it("collects resolved dashboard messages for the dashboard client shell", () => {
        const messages = getRaurusDashboardMessages(
            createRaurusTranslator({
                [RAURUS_MESSAGE_KEY_ENUM.ADMIN_VIEW_SITE]: "Website öffnen",
            })
        );

        expect(messages[RAURUS_MESSAGE_KEY_ENUM.ADMIN_VIEW_SITE]).toBe(
            "Website öffnen"
        );
        expect(messages[RAURUS_MESSAGE_KEY_ENUM.DASHBOARD_LOADING]).toBe(
            "Loading dashboard…"
        );
        expect(
            Object.hasOwn(messages, RAURUS_MESSAGE_KEY_ENUM.LAUNCHER_EDIT_PAGE)
        ).toBeFalsy();
    });
});
