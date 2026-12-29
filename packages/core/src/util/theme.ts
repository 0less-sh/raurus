export const THEME_STORAGE_KEY = "raurus.theme";
export const THEME_ATTRIBUTE = "data-raurus-theme";

export const THEME_ENUM = {
    LIGHT: "light",
    DARK: "dark",
} as const;

export type Theme = (typeof THEME_ENUM)[keyof typeof THEME_ENUM];

export const THEMES = [
    THEME_ENUM.LIGHT,
    THEME_ENUM.DARK,
] as const satisfies readonly Theme[];

export const isTheme = (value: string | null): value is Theme =>
    THEMES.some((theme) => theme === value);

export const toggleTheme = (theme: Theme) =>
    theme === THEME_ENUM.DARK ? THEME_ENUM.LIGHT : THEME_ENUM.DARK;

export const readStoredTheme = (view: Window | null) => {
    if (view === null) {
        return null;
    }

    try {
        const stored = view.localStorage.getItem(THEME_STORAGE_KEY);

        return isTheme(stored) ? stored : null;
    } catch {
        return null;
    }
};

export const writeStoredTheme = (view: Window | null, theme: Theme) => {
    if (view === null) {
        return;
    }

    try {
        view.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (error: unknown) {
        if (!(error instanceof DOMException)) {
            throw error;
        }
    }
};

export const getDocumentTheme = (doc: Document) =>
    doc.documentElement.getAttribute(THEME_ATTRIBUTE) === THEME_ENUM.DARK
        ? THEME_ENUM.DARK
        : THEME_ENUM.LIGHT;

export const applyDocumentTheme = (doc: Document, theme: Theme) => {
    doc.documentElement.setAttribute(THEME_ATTRIBUTE, theme);
};
