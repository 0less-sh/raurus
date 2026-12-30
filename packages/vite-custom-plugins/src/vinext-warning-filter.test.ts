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
    it("filters vinext's pipeline and internal chunk-graph warnings", () => {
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
            {
                code: "MODULE_LEVEL_DIRECTIVE",
                message:
                    'The semantics of the module level directive "use client" in "component.tsx" may not be preserved when bundling.',
            },
            {
                code: "MODULE_LEVEL_DIRECTIVE",
                message:
                    'The semantics of the module level directive "use server" in "action.ts" may not be preserved when bundling.',
            },
            {
                code: "SOURCEMAP_BROKEN",
                message:
                    "Sourcemap is likely to be incorrect: a plugin was used to transform files, but didn't generate a sourcemap for the transformation.",
                plugin: "rsc:inject-async-local-storage",
            },
            {
                code: "SOURCEMAP_BROKEN",
                message:
                    "Sourcemap is likely to be incorrect: a plugin was used to transform files, but didn't generate a sourcemap for the transformation.",
                plugin: "rsc:virtual:vite-rsc/assets-manifest",
            },
            {
                code: "INEFFECTIVE_CHUNK_OPTIMIZATION",
                message:
                    "`avoidRedundantChunkLoads` cannot fold modules into the chunks that already load them: the chunk graph it plans on has 1 import cycle(s) before any fold. Cycle 1: node_modules/vinext/dist/config/config-matchers.js re-exports from node_modules/vinext/dist/utils/external-url.js",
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

        const otherDirective = {
            code: "MODULE_LEVEL_DIRECTIVE",
            message:
                'The semantics of the module level directive "use strict" in "module.js" may not be preserved when bundling.',
        } satisfies Warning;

        const otherSourcemapPlugin = {
            code: "SOURCEMAP_BROKEN",
            message: "Sourcemap is likely to be incorrect.",
            plugin: "some-other-plugin",
        } satisfies Warning;

        const unrelatedChunkOptimization = {
            code: "INEFFECTIVE_CHUNK_OPTIMIZATION",
            message: "`avoidRedundantChunkLoads` cannot fold app modules.",
        } satisfies Warning;

        onWarn(unrelatedDynamic, defaultHandler);
        onWarn(unrelatedCode, defaultHandler);
        onWarn(otherDirective, defaultHandler);
        onWarn(otherSourcemapPlugin, defaultHandler);
        onWarn(unrelatedChunkOptimization, defaultHandler);

        expect(handled).toStrictEqual([
            unrelatedDynamic,
            unrelatedCode,
            otherDirective,
            otherSourcemapPlugin,
            unrelatedChunkOptimization,
        ]);
    });
});
