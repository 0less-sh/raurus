// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import { vinextWarningFilterPlugin } from "./vinext-warning-filter";

type VinextPlugin = ReturnType<typeof vinextWarningFilterPlugin>;

type OnWarn = ReturnType<
    VinextPlugin["config"]
>["build"]["rolldownOptions"]["onwarn"];

type Warning = Parameters<OnWarn>[0];

type DefaultHandler = Parameters<OnWarn>[1];

type ForwardedWarning = Parameters<DefaultHandler>[0];

const getOnWarn = () => {
    const plugin = vinextWarningFilterPlugin();

    expect(plugin.name).toBe("raurus-vinext-warning-filter");

    const config = plugin.config();

    return (warning: Warning, defaultHandler: DefaultHandler) => {
        config.build.rolldownOptions.onwarn(warning, defaultHandler);
    };
};

describe(vinextWarningFilterPlugin, () => {
    it("filters generated virtual RSC warnings and missing debug names", () => {
        const onWarn = getOnWarn();
        const handled: ForwardedWarning[] = [];

        const defaultHandler: DefaultHandler = (warning) => {
            handled.push(warning);
        };

        for (const warning of [
            {
                code: "INEFFECTIVE_DYNAMIC_IMPORT",
                message:
                    'Import "virtual:vinext-rsc-entry" will not be bundled.',
            },
            {
                code: "INEFFECTIVE_DYNAMIC_IMPORT",
                message:
                    'Import "virtual:vite-rsc/client-references" is ineffective.',
            },
            {
                code: "MISSING_CODE_SPLITTING_GROUP_DEBUG_NAME",
                message: "Missing debug name.",
            },
        ] satisfies Warning[]) {
            onWarn(warning, defaultHandler);
        }

        expect(handled).toStrictEqual([]);
    });

    it("forwards unrelated warnings to the default handler", () => {
        const onWarn = getOnWarn();
        const handled: ForwardedWarning[] = [];

        const defaultHandler: DefaultHandler = (warning) => {
            handled.push(warning);
        };

        const unrelatedDynamic = {
            code: "INEFFECTIVE_DYNAMIC_IMPORT",
            message: 'Import "some-other-virtual" is not effective.',
        } satisfies Warning;

        const unrelatedCode = {
            code: "UNUSED_EXTERNAL_IMPORT",
            message: "Unused external import.",
        } satisfies Warning;

        onWarn(unrelatedDynamic, defaultHandler);
        onWarn(unrelatedCode, defaultHandler);

        expect(handled).toStrictEqual([unrelatedDynamic, unrelatedCode]);
    });
});
