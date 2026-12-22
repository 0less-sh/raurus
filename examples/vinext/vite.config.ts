import vinext from "vinext";
import { defineConfig } from "vite-plus";

export default defineConfig({
    build: {
        rolldownOptions: {
            onwarn(warning, defaultHandler) {
                // vinext's generated RSC entries both statically and
                // dynamically import root modules by design.
                const generatedVirtualImport =
                    warning.code === "INEFFECTIVE_DYNAMIC_IMPORT" &&
                    (warning.message.includes("virtual:vinext-rsc-entry") ||
                        warning.message.includes(
                            "virtual:vite-rsc/client-references"
                        ));
                // vinext's client code-splitting groups use name functions
                // without timing-report labels.
                if (
                    generatedVirtualImport ||
                    warning.code === "MISSING_CODE_SPLITTING_GROUP_DEBUG_NAME"
                ) {
                    return;
                }
                defaultHandler(warning);
            },
        },
    },
    plugins: [
        vinext({
            nextConfig: {
                serverExternalPackages: ["react-dom"],
            },
        }),
    ],
});
