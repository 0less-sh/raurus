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
    typeof value === "object" && value !== null;

export const isArray = (value: unknown): value is JsonValue[] =>
    Array.isArray(value);

export const isJsonValue = (value: unknown): value is JsonValue => {
    if (value === null) {
        return true;
    }

    if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
    ) {
        return true;
    }

    if (isArray(value)) {
        return value.every((item) => isJsonValue(item));
    }

    if (isRecord(value)) {
        return Object.values(value).every((item) => isJsonValue(item));
    }

    return false;
};

export const isString = (value: unknown): value is string =>
    typeof value === "string";

export const isBoolean = (value: unknown): value is boolean =>
    typeof value === "boolean";

export const isError = (value: unknown): value is Error =>
    value instanceof Error;
