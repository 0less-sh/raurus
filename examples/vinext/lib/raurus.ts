import type { RaurusPasswordResetEmail } from "@raurus/server";
import { createRaurus } from "@raurus/server";
import { createLocalRepository } from "@raurus/server/database/local";
import { createLocalStorage } from "@raurus/server/storage/local";

import { env } from "./env";

const repository = createLocalRepository({ path: env.RAURUS_DATABASE_PATH });

const sendResetPassword = (message: RaurusPasswordResetEmail): void => {
    console.info(`[raurus] Password reset for ${message.to}: ${message.url}`);
};

export const raurus = createRaurus({
    content: repository,
    authDatabase: repository.database,
    storage: createLocalStorage({
        directory: env.RAURUS_STORAGE_DIR,
        ...(env.RAURUS_SIGNING_SECRET === undefined
            ? {}
            : { signingSecret: env.RAURUS_SIGNING_SECRET }),
    }),
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    ...(env.RAURUS_SETUP_TOKEN === undefined
        ? {}
        : { setupToken: env.RAURUS_SETUP_TOKEN }),
    ...(env.NODE_ENV === "production" ? {} : { sendResetPassword }),
});
