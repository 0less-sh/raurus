import type { Plugin, Rollup } from "vite";

const VINEXT_WARNING_FILTER_PLUGIN_NAME = "raurus-vinext-warning-filter";
const VINEXT_RSC_ENTRY_MODULE = "virtual:vinext-rsc-entry";
const VINEXT_CLIENT_REFERENCES_MODULE = "virtual:vite-rsc/client-references";

type ForwardWarning = (
    warning: Rollup.RollupLogWithString | (() => Rollup.RollupLogWithString)
) => void;

const provideVinextWarningConfig = () => ({
    build: {
        rolldownOptions: {
            // oxlint-disable-next-line typescript/no-deprecated -- vinext's warning schema is exposed through rolldown's legacy onwarn hook
            onwarn(warning: Rollup.RollupLog, defaultHandler: ForwardWarning) {
                const generatedVirtualImport =
                    warning.code === "INEFFECTIVE_DYNAMIC_IMPORT" &&
                    (warning.message.includes(VINEXT_RSC_ENTRY_MODULE) ||
                        warning.message.includes(
                            VINEXT_CLIENT_REFERENCES_MODULE
                        ));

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
});

/**
 * Filters vinext's generated RSC entry and client code-splitting group
 * warnings that do not apply to Raurus examples.
 */
export const vinextWarningFilterPlugin = () =>
    ({
        name: VINEXT_WARNING_FILTER_PLUGIN_NAME,
        config: provideVinextWarningConfig,
    }) satisfies Plugin;
