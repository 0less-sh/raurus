import { defineConfig } from "vite-plus";

import oxignore from "./oxcignore.json" with { type: "json" };

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [...oxignore],
  },
  lint: {
    ignorePatterns: [...oxignore, "**/playground/**/*", "**/examples"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        files: ["**/*.test.ts"],
        rules: { "typescript/unbound-method": "off" },
      },
    ],
  },
});
