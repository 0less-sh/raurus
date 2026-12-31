import { toJsonSchema } from "@valibot/to-json-schema";
import type {
    ConversionConfig,
    JsonSchema,
    OverrideSchemaContext,
} from "@valibot/to-json-schema";
import type { BaseIssue, BaseSchema } from "valibot";

type Schema = BaseSchema<unknown, unknown, BaseIssue<unknown>>;

type JsonSchemaOverride = (
    context: OverrideSchemaContext
) => JsonSchema | null | undefined;

const convert =
    (
        schema: Schema,
        typeMode: "input" | "output",
        overrideSchema?: JsonSchemaOverride
    ) =>
    (options: { target: "draft-07" | "draft-2020-12" | "openapi-3.0" }) => {
        const config: ConversionConfig =
            overrideSchema === undefined
                ? { target: options.target, typeMode }
                : { target: options.target, typeMode, overrideSchema };

        return toJsonSchema(schema, config);
    };

export const withJsonSchema = <const TSchema extends Schema>(
    schema: TSchema,
    overrideSchema?: JsonSchemaOverride
) => {
    const standard = {
        ...schema["~standard"],
        jsonSchema: {
            input: convert(schema, "input", overrideSchema),
            output: convert(schema, "output", overrideSchema),
        },
    };

    Object.defineProperty(schema, "~standard", {
        configurable: true,
        enumerable: true,
        value: standard,
    });

    return schema;
};
