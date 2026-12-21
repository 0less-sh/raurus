import vinext from "vinext";
import { defineConfig } from "vite-plus";

export default defineConfig({
    plugins: [
        vinext({
            nextConfig: {
                serverExternalPackages: ["react-dom"],
            },
        }),
    ],
});
