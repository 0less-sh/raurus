// oxlint-disable vitest/max-expects -- unit tests assert related positive, negative, and edge outcomes together.
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import {
    applyDocumentTheme,
    getDocumentTheme,
    isTheme,
    readStoredTheme,
    THEME_ATTRIBUTE,
    THEME_ENUM,
    THEME_STORAGE_KEY,
    THEMES,
    toggleTheme,
    writeStoredTheme,
} from "./theme";

describe("theme helpers", () => {
    beforeEach(() => {
        document.documentElement.classList.remove("dark");
        document.documentElement.removeAttribute(THEME_ATTRIBUTE);
        localStorage.removeItem(THEME_STORAGE_KEY);
    });

    afterEach(() => {
        document.documentElement.classList.remove("dark");
        document.documentElement.removeAttribute(THEME_ATTRIBUTE);
        localStorage.removeItem(THEME_STORAGE_KEY);
    });

    it("lists themes and toggles between dark and light", () => {
        expect(THEMES).toStrictEqual([THEME_ENUM.LIGHT, THEME_ENUM.DARK]);
        expect(toggleTheme(THEME_ENUM.DARK)).toBe(THEME_ENUM.LIGHT);
        expect(toggleTheme(THEME_ENUM.LIGHT)).toBe(THEME_ENUM.DARK);
    });

    it("reads and applies the Raurus theme attribute without touching the app dark class", () => {
        document.documentElement.classList.add("dark");

        expect(getDocumentTheme(document)).toBe(THEME_ENUM.LIGHT);

        applyDocumentTheme(document, THEME_ENUM.DARK);

        expect(getDocumentTheme(document)).toBe(THEME_ENUM.DARK);
        expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe(
            THEME_ENUM.DARK
        );
        expect(
            document.documentElement.classList.contains("dark")
        ).toBeTruthy();

        applyDocumentTheme(document, THEME_ENUM.LIGHT);

        expect(getDocumentTheme(document)).toBe(THEME_ENUM.LIGHT);
        expect(document.documentElement.getAttribute(THEME_ATTRIBUTE)).toBe(
            THEME_ENUM.LIGHT
        );
        expect(
            document.documentElement.classList.contains("dark")
        ).toBeTruthy();
    });

    it("reads, writes, and validates stored themes", () => {
        expect(readStoredTheme(window)).toBeNull();
        expect(readStoredTheme(null)).toBeNull();

        writeStoredTheme(window, THEME_ENUM.DARK);

        expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
        expect(readStoredTheme(window)).toBe(THEME_ENUM.DARK);

        localStorage.setItem(THEME_STORAGE_KEY, "sepia");

        expect(readStoredTheme(window)).toBeNull();
        expect(isTheme("dark")).toBeTruthy();
        expect(isTheme("light")).toBeTruthy();
        expect(isTheme("sepia")).toBeFalsy();
        expect(isTheme(null)).toBeFalsy();

        writeStoredTheme(null, THEME_ENUM.LIGHT);

        expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("sepia");
    });
});
