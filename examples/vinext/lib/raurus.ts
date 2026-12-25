import type { RaurusPasswordResetEmail } from "@raurus/server";
import { createRaurus } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";

import { appenv } from "./appenv";

const repository = createLocalRepository({ path: appenv.RAURUS_DATABASE_PATH });

const sendResetPassword = (message: RaurusPasswordResetEmail): void => {
    console.info(`[raurus] Password reset for ${message.to}: ${message.url}`);
};

export const raurus = createRaurus({
    content: repository,
    authDatabase: repository.database,
    storage: createLocalStorage({
        directory: appenv.RAURUS_STORAGE_DIR,
        ...(appenv.RAURUS_SIGNING_SECRET === undefined
            ? {}
            : { signingSecret: appenv.RAURUS_SIGNING_SECRET }),
    }),
    baseURL: appenv.BETTER_AUTH_URL,
    secret: appenv.BETTER_AUTH_SECRET,
    ...(appenv.RAURUS_SETUP_TOKEN === undefined
        ? {}
        : { setupToken: appenv.RAURUS_SETUP_TOKEN }),
    ...(appenv.NODE_ENV === "production" ? {} : { sendResetPassword }),
});
