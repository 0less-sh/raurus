// This file has been automatically migrated to valid ESM format by Storybook.
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { StorybookConfig } from "@storybook/web-components-vite";
import tailwindcss from "@tailwindcss/vite";

/**
 * This function is used to resolve the absolute path of a package.
 * It is needed in projects that use Yarn PnP or are set up within a monorepo.
 */
const __dirname = import.meta.dirname;

const getAbsolutePath = (value: string) =>
    path.dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)));

const config: StorybookConfig = {
    stories: ["../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
    addons: [
        getAbsolutePath("@chromatic-com/storybook"),
        getAbsolutePath("@storybook/addon-vitest"),
        getAbsolutePath("@storybook/addon-mcp"),
    ],
    framework: getAbsolutePath("@storybook/web-components-vite"),
    viteFinal: (viteConfig) => {
        viteConfig.resolve ??= {};
        viteConfig.resolve.alias ??= {
            "@": path.resolve(__dirname, "../src"),
        };
        viteConfig.plugins ??= [];
        viteConfig.plugins.push(tailwindcss());

        return viteConfig;
    },
};

export default config;
