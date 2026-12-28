import type { Auth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";

import { RAURUS_OPERATION_ENUM } from "../authorization";
import type { RaurusAuthorization } from "../authorization";

const pendingSchemas = new WeakMap<Auth, Promise<void>>();

export const ensureAuthSchema = async (auth: Auth) => {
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
) => {
    const publicReads = options.publicReads ?? true;
    const publicDocs = options.publicDocs ?? false;

    const authorize: RaurusAuthorization = async ({ request, operation }) => {
        if (
            publicReads &&
            (operation === RAURUS_OPERATION_ENUM.PAGE_READ ||
                operation === RAURUS_OPERATION_ENUM.ASSET_READ)
        ) {
            return { allowed: true };
        }

        if (publicDocs && operation === RAURUS_OPERATION_ENUM.DOCS_READ) {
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

    return authorize;
};
