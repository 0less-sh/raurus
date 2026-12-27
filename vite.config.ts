import oxfmt from "ultracite/oxfmt";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";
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
        ignorePatterns: [
            ...new Set([...oxfmt.ignorePatterns, ...ignorePatterns]),
        ],
        tabWidth: 4,
        overrides: [
            {
                files: [
                    "packages/react/**/*.{jsx,tsx}",
                    "packages/local-react/**/*.{jsx,tsx}",
                ],
                options: {
                    bracketSameLine: false,
                    jsxSingleQuote: false,
                },
            },
        ],
    },
    lint: {
        env: core.env,
        ignorePatterns: [
            ...new Set([...core.ignorePatterns, ...ignorePatterns]),
            // Type-aware lint follows `@raurus/core-ui/*` into its `dist/` exports,
            // which do not exist on a fresh clone. Examples are type-checked by
            // their own framework build instead.
            "**/examples",
        ],
        extends: [core, react, vitest],
        jsPlugins: [
            { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
        ],
        rules: {
            "vite-plus/prefer-vite-plus-imports": "error",
        },
        overrides: [
            {
                files: [
                    "packages/react/**/*.{ts,tsx}",
                    "packages/local-react/**/*.{ts,tsx}",
                ],
                rules: {
                    "react/jsx-filename-extension": [
                        "error",
                        { extensions: [".tsx"] },
                    ],
                },
            },
        ],
        options: { typeAware: true, typeCheck: true },
    },
});
