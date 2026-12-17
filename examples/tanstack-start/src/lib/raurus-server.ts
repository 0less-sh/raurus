import { resolve } from "node:path";

import { createMemoryRepository, createRaurusServer } from "@raurus/server";
import type { RaurusServer } from "@raurus/server";

import type { LocalStorage } from "./local-storage";
import { createLocalStorage } from "./local-storage";

const DEFAULT_STORAGE_DIRECTORY = ".data/uploads";
const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const maxUploadBytes = DEFAULT_MAX_UPLOAD_BYTES;

export interface TanStackStartRaurusBackend {
    storage: LocalStorage;
    server: RaurusServer;
    /** Handles signed uploads first, then forwards to the Raurus API handler. */
    fetch: (request: Request) => Promise<Response>;
}

export const createTanStackStartRaurusBackend =
    (): TanStackStartRaurusBackend => {
        const storage = createLocalStorage({
            directory: resolve(
                process.env["RAURUS_STORAGE_DIR"] ?? DEFAULT_STORAGE_DIRECTORY
            ),
            maxBytes: maxUploadBytes,
        });
        const server = createRaurusServer({
            storage,
            database: createMemoryRepository(),
            upload: { maxBytes: maxUploadBytes },
        });

        return {
            storage,
            server,
            fetch: async (request: Request): Promise<Response> => {
                const uploadResponse =
                    await storage.handleUploadRequest(request);
                if (uploadResponse !== null) {
                    return uploadResponse;
                }

                return await server.fetch(request);
            },
        };
    };
