import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig(({ mode }) => ({
    worker: defineWorker({
        name: "vinext-example",
        entrypoint: "vinext/server/fetch-handler",
        compatibilityDate: "2026-12-20",
        compatibilityFlags: ["nodejs_compat"],
        assets: {
            htmlHandling: "none",
            notFoundHandling: "none",
            runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
        },
        observability: {
            enabled: true,
        },
        env: {
            ASSETS: bindings.assets(),
            DB: bindings.d1({ name: "vinext-example" }),
            UPLOADS: bindings.r2({ name: "vinext-example-uploads" }),
            BETTER_AUTH_SECRET: bindings.secret(),
            RAURUS_SIGNING_SECRET: bindings.secret(),
            RAURUS_SETUP_TOKEN: bindings.secret(),
            NODE_ENV: bindings.text(
                mode === "production" ? "production" : "development"
            ),
        },
    }),
}));
