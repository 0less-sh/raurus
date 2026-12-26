export const DEFAULT_LOCAL_DEBOUNCE_MS = 400;
export const DEFAULT_LOCAL_MAX_ASSET_BYTES = 10 * 1024 * 1024;

export const LOCAL_IMAGE_TYPE_ENUM = {
    PNG: "image/png",
    JPEG: "image/jpeg",
    WEBP: "image/webp",
    GIF: "image/gif",
    AVIF: "image/avif",
} as const;

export type LocalImageType =
    (typeof LOCAL_IMAGE_TYPE_ENUM)[keyof typeof LOCAL_IMAGE_TYPE_ENUM];

export const DEFAULT_LOCAL_ALLOWED_IMAGE_TYPES = [
    LOCAL_IMAGE_TYPE_ENUM.PNG,
    LOCAL_IMAGE_TYPE_ENUM.JPEG,
    LOCAL_IMAGE_TYPE_ENUM.WEBP,
    LOCAL_IMAGE_TYPE_ENUM.GIF,
    LOCAL_IMAGE_TYPE_ENUM.AVIF,
] as const satisfies readonly LocalImageType[];

export const DEFAULT_LOCAL_DRAWER_HINT =
    "Edits autosave in this browser. Publish copies the saved draft to the locally stored published page. Placeholders you haven't edited keep their authored content.";
