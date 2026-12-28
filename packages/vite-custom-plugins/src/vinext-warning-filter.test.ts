// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
import { describe, expect, it } from "vite-plus/test";

import { vinextWarningFilterPlugin } from "./vinext-warning-filter";

const callHook = (
    hook: unknown,
    args: readonly unknown[],
    thisArg?: unknown
): unknown => {
    if (typeof hook !== "function") {
        throw new TypeError("Expected a function-valued plugin hook.");
    }

    return Reflect.apply(hook, thisArg, [...args]);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null;

const getOnWarn = (): ((warning: unknown, defaultHandler: unknown) => void) => {
    const plugin = vinextWarningFilterPlugin();

    expect(plugin.name).toBe("raurus-vinext-warning-filter");

    const config = callHook(plugin.config, [
        {},
        { command: "build", mode: "production" },
    ]);

    if (!isRecord(config) || !isRecord(config["build"])) {
        throw new TypeError("Expected build config from plugin.config.");
    }

    const { build } = config;

    if (!isRecord(build["rolldownOptions"])) {
        throw new TypeError("Expected rolldownOptions from plugin.config.");
    }

    const onWarnHook = build["rolldownOptions"]["onwarn"];

    if (typeof onWarnHook !== "function") {
        throw new TypeError("Expected rolldownOptions.onwarn.");
    }

    return (warning, defaultHandler) => {
        Reflect.apply(onWarnHook, undefined, [warning, defaultHandler]);
    };
};

describe(vinextWarningFilterPlugin, () => {
    it("filters generated virtual RSC warnings and missing debug names", () => {
        const onWarn = getOnWarn();
        const handled: unknown[] = [];

        const defaultHandler = (warning: unknown): void => {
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
        ]) {
            onWarn(warning, defaultHandler);
        }

        expect(handled).toStrictEqual([]);
    });

    it("forwards unrelated warnings to the default handler", () => {
        const onWarn = getOnWarn();
        const handled: unknown[] = [];

        const defaultHandler = (warning: unknown): void => {
            handled.push(warning);
        };

        const unrelatedDynamic = {
            code: "INEFFECTIVE_DYNAMIC_IMPORT",
            message: 'Import "some-other-virtual" is not effective.',
        };

        const unrelatedCode = {
            code: "UNUSED_EXTERNAL_IMPORT",
            message: "Unused external import.",
        };

        onWarn(unrelatedDynamic, defaultHandler);
        onWarn(unrelatedCode, defaultHandler);

        expect(handled).toStrictEqual([unrelatedDynamic, unrelatedCode]);
    });
});
