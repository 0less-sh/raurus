import type { RaurusPasswordResetEmail } from "@raurus/server";
import { createRaurus } from "@raurus/server";
import { d1Repository } from "@raurus/server/database/d1";
import { r2BucketStorage } from "@raurus/server/storage/r2";
import { env as cloudflareEnv } from "cloudflare:workers";

import { appenv } from "./appenv";

const sendResetPassword = (message: RaurusPasswordResetEmail): void => {
    console.info(`[raurus] Password reset for ${message.to}: ${message.url}`);
};

export const raurus = createRaurus({
    content: d1Repository(cloudflareEnv.DB),
    authDatabase: cloudflareEnv.DB,
    storage: r2BucketStorage({
        bucket: cloudflareEnv.UPLOADS,
        signingSecret: appenv.RAURUS_SIGNING_SECRET,
    }),
    baseURL: (request) => new URL(request.url).origin,
    secret: appenv.BETTER_AUTH_SECRET,
    ...(appenv.RAURUS_SETUP_TOKEN === undefined
        ? {}
        : { setupToken: appenv.RAURUS_SETUP_TOKEN }),
    ...(appenv.NODE_ENV === "production" ? {} : { sendResetPassword }),
});
