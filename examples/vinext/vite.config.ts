import { vinextWarningFilterPlugin } from "@raurus/vite-custom-plugins";
import vinext from "vinext";
import { defineConfig } from "vite-plus";

export default defineConfig({
    plugins: [
        vinextWarningFilterPlugin(),
        vinext({
            nextConfig: {
                serverExternalPackages: ["react-dom"],
            },
        }),
    ],
});
