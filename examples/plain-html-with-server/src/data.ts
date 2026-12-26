import type { Data } from "@raurus/core-ui";

export const API_PATH = "/_raurus/api";
export const ADMIN_PATH = "/_raurus";
export const SAVE_DEBOUNCE_MS = 700;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

export const isPlaceholderData = (value: unknown): value is Data => {
    if (!isRecord(value) || typeof value["placeholder_id"] !== "string") {
        return false;
    }
    if (value["type"] === "text") {
        return typeof value["content"] === "string";
    }
    if (value["type"] === "image") {
        return (
            typeof value["url"] === "string" && typeof value["alt"] === "string"
        );
    }
    if (value["type"] === "link") {
        return (
            typeof value["text"] === "string" &&
            typeof value["link"] === "string"
        );
    }
    return false;
};

export const parsePlaceholderItems = (items: readonly unknown[]): Data[] => {
    const placeholders: Data[] = [];
    for (const item of items) {
        if (!isPlaceholderData(item)) {
            throw new Error("A stored Placeholder is not valid.");
        }
        placeholders.push(item);
    }
    return placeholders;
};

export const samePlaceholderData = (left: Data, right: Data): boolean => {
    if (
        left.placeholder_id !== right.placeholder_id ||
        left.type !== right.type
    ) {
        return false;
    }
    if (left.type === "text" && right.type === "text") {
        return left.content === right.content;
    }
    if (left.type === "image" && right.type === "image") {
        return left.url === right.url && left.alt === right.alt;
    }
    if (left.type === "link" && right.type === "link") {
        return left.link === right.link && left.text === right.text;
    }
    return false;
};

export const placeholderMapsEqual = (
    left: ReadonlyMap<string, Data>,
    right: ReadonlyMap<string, Data>
): boolean => {
    if (left.size !== right.size) {
        return false;
    }
    for (const [id, data] of left) {
        const other = right.get(id);
        if (other === undefined || !samePlaceholderData(data, other)) {
            return false;
        }
    }
    return true;
};

export const toPlaceholderMap = (
    placeholders: readonly Data[]
): Map<string, Data> =>
    new Map(
        placeholders.map((placeholder) => [
            placeholder.placeholder_id,
            placeholder,
        ])
    );

export const normalizePathname = (pathname: string): string => {
    let decoded = pathname;
    try {
        decoded = decodeURI(pathname);
    } catch {
        decoded = pathname;
    }
    const prefixed = decoded.startsWith("/") ? decoded : `/${decoded}`;
    const trimmed = prefixed.replace(/\/+$/u, "");
    return trimmed.length === 0 ? "/" : trimmed;
};

export const errorMessage = (error: unknown, fallback: string): string =>
    error instanceof Error && error.message.length > 0
        ? error.message
        : fallback;
