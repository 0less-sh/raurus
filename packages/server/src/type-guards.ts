export type JsonValue =
    | string
    | number
    | boolean
    | null
    | JsonValue[]
    | { [key: string]: JsonValue };

export interface JsonObject {
    [key: string]: JsonValue;
}

export const isRecord = (value: unknown): value is JsonObject =>
    typeof value === "object" && value !== null && !Array.isArray(value);

export const isString = (value: unknown): value is string =>
    typeof value === "string";

interface CookieHeaders {
    get: (name: string) => string | null;
    getSetCookie?: () => string[];
}

export const getSetCookieValues: (
    headers: CookieHeaders | null | undefined
) => string[] = (headers) => {
    if (headers === null || headers === undefined) {
        return [];
    }

    if (headers.getSetCookie !== undefined) {
        return headers.getSetCookie();
    }

    const combined = headers.get("set-cookie");

    return combined === null ? [] : [combined];
};
