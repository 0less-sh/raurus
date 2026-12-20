import { bindings, defineConfig } from "cf/config";

export default defineConfig(({ mode }) => ({
    worker: {
        name: "tstart-cf-example",
        compatibilityDate: "2026-12-20",
        compatibilityFlags: ["nodejs_compat"],
        entrypoint: "@tanstack/react-start/server-entry",
        observability: {
            enabled: true,
        },
        env: {
            DB: bindings.d1({ name: "tstart-cf-example" }),
            UPLOADS: bindings.r2({ name: "tstart-cf-example-uploads" }),
            BETTER_AUTH_SECRET: bindings.secret(),
            RAURUS_SIGNING_SECRET: bindings.secret(),
            RAURUS_SETUP_TOKEN: bindings.secret(),
            NODE_ENV: bindings.text(
                mode === "production" ? "production" : "development"
            ),
        },
    },
}));
