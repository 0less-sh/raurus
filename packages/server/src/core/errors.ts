import type { FailureCode } from "./types";

/**
 * The single error type thrown by adapters. `code` is always present so
 * callers map it to an HTTP status without a fallback. Unexpected bugs
 * (programming errors) surface as plain `Error`s, never `AdapterError`.
 */
export class AdapterError extends Error {
    readonly code: FailureCode;

    constructor(code: FailureCode, message: string, options?: { cause?: unknown }) {
        super(message, options);
        this.name = "AdapterError";
        this.code = code;
    }
}

export function isAdapterError(error: unknown): error is AdapterError {
    return error instanceof AdapterError;
}
