import type { Plugin } from "vite";

const VINEXT_WARNING_FILTER_PLUGIN_NAME = "raurus-vinext-warning-filter";
const VINEXT_RSC_ENTRY_MODULE = "virtual:vinext-rsc-entry";
const VINEXT_CLIENT_REFERENCES_MODULE = "virtual:vite-rsc/client-references";

/**
 * Filters vinext's generated RSC entry and client code-splitting group
 * warnings that do not apply to Raurus examples.
 */
export const vinextWarningFilterPlugin = (): Plugin => ({
    name: VINEXT_WARNING_FILTER_PLUGIN_NAME,
    config() {
        return {
            build: {
                rolldownOptions: {
                    // oxlint-disable-next-line typescript/no-deprecated -- vinext's warning schema is exposed through rolldown's legacy onwarn hook
                    onwarn(warning, defaultHandler) {
                        // vinext's generated RSC entries both statically and
                        // dynamically import root modules by design.
                        const generatedVirtualImport =
                            warning.code === "INEFFECTIVE_DYNAMIC_IMPORT" &&
                            (warning.message.includes(
                                VINEXT_RSC_ENTRY_MODULE
                            ) ||
                                warning.message.includes(
                                    VINEXT_CLIENT_REFERENCES_MODULE
                                ));

                        // vinext's client code-splitting groups use name
                        // functions without timing-report labels.
                        if (
                            generatedVirtualImport ||
                            warning.code ===
                                "MISSING_CODE_SPLITTING_GROUP_DEBUG_NAME"
                        ) {
                            return;
                        }

                        defaultHandler(warning);
                    },
                },
            },
        };
    },
});
