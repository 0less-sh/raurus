export const DEFAULT_ADMIN_PATH = "/_raurus";

export const ADMIN_THEME_ATTRIBUTE = "data-raurus-theme";
export const ADMIN_THEME_STORAGE_KEY = "raurus.theme";

export const ADMIN_THEME_ENUM = {
    LIGHT: "light",
    DARK: "dark",
} as const;

export type AdminTheme =
    (typeof ADMIN_THEME_ENUM)[keyof typeof ADMIN_THEME_ENUM];

export const ADMIN_THEMES = [
    ADMIN_THEME_ENUM.LIGHT,
    ADMIN_THEME_ENUM.DARK,
] as const satisfies readonly AdminTheme[];

export const SETUP_CLAIM_ID = "raurus:setup-claim";
export const MAX_ADMIN_BODY_BYTES = 64 * 1024;
export const SETUP_CLAIM_TTL_MS = 10 * 60 * 1000;
export const RESET_PASSWORD_TOKEN_EXPIRES_IN_SECONDS = 60 * 60;
export const RECOVERY_ATTEMPT_LIMIT = 5;
export const RECOVERY_ATTEMPT_WINDOW_MS = 60 * 1000;
export const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 7;
export const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export const CONTENT_SECURITY_POLICY =
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data: http: https:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

export const ADMIN_BUTTON_VARIANT_ENUM = {
    PRIMARY: "primary",
    SECONDARY: "secondary",
} as const;

export type AdminButtonVariant =
    (typeof ADMIN_BUTTON_VARIANT_ENUM)[keyof typeof ADMIN_BUTTON_VARIANT_ENUM];

export const ADMIN_BUTTON_VARIANTS = [
    ADMIN_BUTTON_VARIANT_ENUM.PRIMARY,
    ADMIN_BUTTON_VARIANT_ENUM.SECONDARY,
] as const satisfies readonly AdminButtonVariant[];

export const REDIRECT_STATUSES = [302, 303] as const;

export type RedirectStatus = (typeof REDIRECT_STATUSES)[number];

export const HISTORY_MODE_ENUM = {
    PUSH: "push",
    REPLACE: "replace",
} as const;

export type HistoryMode =
    (typeof HISTORY_MODE_ENUM)[keyof typeof HISTORY_MODE_ENUM];

export const HISTORY_MODES = [
    HISTORY_MODE_ENUM.PUSH,
    HISTORY_MODE_ENUM.REPLACE,
] as const satisfies readonly HistoryMode[];

export const DASHBOARD_QUERY_KEY_PREFIX = "raurus-dashboard";
