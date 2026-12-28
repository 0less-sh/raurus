import { RAURUS_MESSAGES_EN, RAURUS_MESSAGE_KEY_ENUM } from "@raurus/shared";

export const DEFAULT_BROWSER_DEBOUNCE_MS = 400;
export const DEFAULT_BROWSER_MAX_ASSET_BYTES = 10 * 1024 * 1024;

export const BROWSER_IMAGE_TYPE_ENUM = {
    PNG: "image/png",
    JPEG: "image/jpeg",
    WEBP: "image/webp",
    GIF: "image/gif",
    AVIF: "image/avif",
} as const;

export type BrowserImageType =
    (typeof BROWSER_IMAGE_TYPE_ENUM)[keyof typeof BROWSER_IMAGE_TYPE_ENUM];

export const DEFAULT_BROWSER_ALLOWED_IMAGE_TYPES = [
    BROWSER_IMAGE_TYPE_ENUM.PNG,
    BROWSER_IMAGE_TYPE_ENUM.JPEG,
    BROWSER_IMAGE_TYPE_ENUM.WEBP,
    BROWSER_IMAGE_TYPE_ENUM.GIF,
    BROWSER_IMAGE_TYPE_ENUM.AVIF,
] as const satisfies readonly BrowserImageType[];

export const DEFAULT_BROWSER_DRAWER_HINT_KEY =
    RAURUS_MESSAGE_KEY_ENUM.DRAWER_HINT_BROWSER;

export const DEFAULT_BROWSER_DRAWER_HINT =
    RAURUS_MESSAGES_EN[DEFAULT_BROWSER_DRAWER_HINT_KEY];
