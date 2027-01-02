import oxfmt from "ultracite/oxfmt";
import antislop from "ultracite/oxlint/anti-slop";
import astro from "ultracite/oxlint/astro";
import core from "ultracite/oxlint/core";
import drizzle from "ultracite/oxlint/drizzle";
import landmines from "ultracite/oxlint/landmines";
import next from "ultracite/oxlint/next";
import playwright from "ultracite/oxlint/playwright";
import react from "ultracite/oxlint/react";
import storybook from "ultracite/oxlint/storybook";
import tanstack from "ultracite/oxlint/tanstack";
import vitest from "ultracite/oxlint/vitest";
import { defineConfig } from "vite-plus";

const ignorePatterns = [
    "**/node_modules",
    "**/dist",
    "**/.next",
    "**/.vinext",
    "**/.cloudflare",
    "**/.wrangler",
    "**/.data",
    "**/.changeset",
    "**/CHANGELOG.md",
    "**/.claude",
    "**/.codex",
    "**/.opencode",
    "**/.commandcode",
    "**/.vite-hooks",
    "**/.vscode",
    "**/.zed",
    "**/docs",
    "**/coverage",
    "**/*.gen.*",
    "**/routeTree.gen.ts",
    "**/components/ui/**",
    "**/migrations/meta",
    "**/.vitepress/cache",
    "**/openapi.json",
    "**/next-env.d.ts",
    "**/worker-configuration.d.ts",
    "**/pnpm-lock.yaml",
];

export default defineConfig({
    staged: {
        "*": "vp check --fix",
    },
    fmt: {
        ...oxfmt,
        tabWidth: 4,
        ignorePatterns: [
            ...new Set([...oxfmt.ignorePatterns, ...ignorePatterns]),
        ],
        overrides: [
            {
                files: [
                    "packages/react/**/*.{jsx,tsx}",
                    "packages/browser-react/**/*.{jsx,tsx}",
                ],
                options: {
                    bracketSameLine: false,
                    jsxSingleQuote: false,
                },
            },
        ],
    },
    lint: {
        env: {
            ...core.env,
            browser: true,
        },
        ignorePatterns: [
            ...new Set([...core.ignorePatterns, ...ignorePatterns]),
            "**/examples",
        ],
        extends: [
            core,
            react,
            tanstack,
            vitest,
            astro,
            next,
            storybook,
            drizzle,
            playwright,
            antislop,
            landmines,
        ],
        jsPlugins: [
            {
                name: "vite-plus",
                specifier: "vite-plus/oxlint-plugin",
            },
        ],
        rules: {
            "vite-plus/prefer-vite-plus-imports": "error",
        },
        options: {
            typeAware: true,
            typeCheck: true,
        },
        overrides: [
            {
                files: [
                    "packages/react/**/*.{ts,tsx}",
                    "packages/browser-react/**/*.{ts,tsx}",
                ],
                rules: {
                    "react/jsx-filename-extension": [
                        "error",
                        {
                            extensions: [".tsx"],
                        },
                    ],
                },
            },
            {
                files: [
                    "packages/vue/**/*.{ts,tsx}",
                    "packages/browser-vue/**/*.{ts,tsx}",
                ],
                rules: {
                    "react-hooks/rules-of-hooks": "off",
                },
            },
        ],
    },
});
