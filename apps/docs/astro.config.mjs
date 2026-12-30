import fumadocs from "@fumadocs/astro";
import tailwindcss from "@tailwindcss/vite";
// @ts-check
import { defineConfig } from "astro/config";

// Defaults to a GitHub Pages project site at /raurus. The release workflow
// passes GitHub Pages' base_path and origin when deploying.
const configuredBase = process.env.PUBLIC_BASE_PATH ?? "/raurus";
const base = configuredBase === "" ? "/" : configuredBase;
const site = process.env.PUBLIC_SITE_URL ?? "https://0less-sh.github.io";

export default defineConfig({
    site,
    base,
    integrations: [
        // `output: "string"` makes processed Markdown available to docsLlms for
        // page `.md`, `llms.txt`, and `llms-full.txt` endpoints at build time.
        fumadocs({
            components: "./src/components/mdx.tsx",
            includeProcessedMarkdown: { output: "string" },
        }),
    ],
    vite: {
        plugins: [tailwindcss()],
    },
});
