export class LocalStorageError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = "LocalStorageError";
    }
}
