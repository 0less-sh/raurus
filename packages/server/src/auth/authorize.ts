import type { Auth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";

import type { RaurusAuthorization } from "../authorization";

const pendingSchemas = new WeakMap<Auth, Promise<void>>();

export const ensureAuthSchema = async (auth: Auth): Promise<void> => {
    const existing = pendingSchemas.get(auth);
    if (existing !== undefined) {
        await existing;
        return;
    }

    const pending = (async () => {
        const { runMigrations } = await getMigrations(auth.options);
        await runMigrations();
    })();
    pendingSchemas.set(auth, pending);
    try {
        await pending;
    } catch (error: unknown) {
        pendingSchemas.delete(auth);
        throw error;
    }
};

export interface RaurusAuthorizeOptions {
    /** Allow `page:read` and `asset:read` without a session. Defaults to true. */
    publicReads?: boolean;
    /** Allow `docs:read` without a session. Defaults to false. */
    publicDocs?: boolean;
}

export const createRaurusAuthorize = (
    auth: Auth,
    options: RaurusAuthorizeOptions = {}
): RaurusAuthorization => {
    const publicReads = options.publicReads ?? true;
    const publicDocs = options.publicDocs ?? false;

    return async ({ request, operation }) => {
        if (
            publicReads &&
            (operation === "page:read" || operation === "asset:read")
        ) {
            return { allowed: true };
        }
        if (publicDocs && operation === "docs:read") {
            return { allowed: true };
        }

        await ensureAuthSchema(auth);
        const session = await auth.api.getSession({
            headers: request.headers,
        });
        if (session !== null) {
            return { allowed: true };
        }

        return { allowed: false, status: 401 };
    };
};
