import { precompile } from "@ark/aot/unplugin";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
    build: {
        // The client entry includes Raurus's editing UI and widget bundle.
        chunkSizeWarningLimit: 600,
    },
    resolve: {
        tsconfigPaths: true,
    },
    plugins: [
        paraglideVitePlugin({
            project: "./project.inlang",
            outdir: "./src/paraglide",
            emitTsDeclarations: true,
            cookieName: "PARAGLIDE_LOCALE",
            strategy: ["url", "cookie", "preferredLanguage", "baseLocale"],
            routeStrategies: [
                { match: "/_raurus", exclude: true },
                { match: "/_raurus/:path(.*)?", exclude: true },
            ],
            urlPatterns: [
                {
                    pattern: "/",
                    localized: [
                        ["en", "/"],
                        ["de", "/de"],
                    ],
                },
                {
                    pattern: "/features",
                    localized: [
                        ["en", "/features"],
                        ["de", "/de/funktionen"],
                    ],
                },
                {
                    pattern: "/pricing",
                    localized: [
                        ["en", "/pricing"],
                        ["de", "/de/preise"],
                    ],
                },
                {
                    pattern: "/guide",
                    localized: [
                        ["en", "/guide"],
                        ["de", "/de/anleitung"],
                    ],
                },
                {
                    pattern: "/about",
                    localized: [
                        ["en", "/about"],
                        ["de", "/de/ueber-uns"],
                    ],
                },
                {
                    pattern: "/contact",
                    localized: [
                        ["en", "/contact"],
                        ["de", "/de/kontakt"],
                    ],
                },
                {
                    pattern: "/blog/:slug",
                    localized: [
                        ["en", "/blog/:slug"],
                        ["de", "/de/neuigkeiten/:slug"],
                    ],
                },
                {
                    pattern: "/:path(.*)?",
                    localized: [
                        ["en", "/:path(.*)?"],
                        ["de", "/de/:path(.*)?"],
                    ],
                },
            ],
        }),
        tailwindcss(),
        tanstackStart(),
        precompile.vite(),
        react(),
    ],
    test: {
        include: ["e2e/**/*.test.ts"],
        environment: "node",
        testTimeout: 60_000,
        hookTimeout: 120_000,
    },
});
