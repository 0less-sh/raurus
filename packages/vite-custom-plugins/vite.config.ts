import { defineConfig } from "vite-plus";

export default defineConfig({
    pack: {
        platform: "node",
        fixedExtension: false,
        dts: {
            generator: "tsrs",
        },
        entry: ["./src/index.ts"],
        deps: {
            neverBundle: ["vite"],
        },
    },
});
