import type { RaurusPasswordResetEmail } from "@raurus/server";
import { createRaurus } from "@raurus/server";
import { d1Repository } from "@raurus/server/database/d1";
import { r2BucketStorage } from "@raurus/server/storage/r2";
import { env as cloudflareEnv } from "cloudflare:workers";

import { env } from "./env";

const sendResetPassword = (message: RaurusPasswordResetEmail): void => {
    console.info(`[raurus] Password reset for ${message.to}: ${message.url}`);
};

export const raurus = createRaurus({
    content: d1Repository(cloudflareEnv.DB),
    authDatabase: cloudflareEnv.DB,
    storage: r2BucketStorage({
        bucket: cloudflareEnv.UPLOADS,
        signingSecret: env.RAURUS_SIGNING_SECRET,
    }),
    baseURL: (request) => new URL(request.url).origin,
    secret: env.BETTER_AUTH_SECRET,
    ...(env.RAURUS_SETUP_TOKEN === undefined
        ? {}
        : { setupToken: env.RAURUS_SETUP_TOKEN }),
    ...(env.NODE_ENV === "production" ? {} : { sendResetPassword }),
});
