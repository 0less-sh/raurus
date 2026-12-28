import { createRaurusTranslator } from "@raurus/shared";
import type { RaurusMessageValues } from "@raurus/shared";

import * as messages from "../paraglide/messages.js";

const toMessageId = (key: string) => key.replaceAll(".", "_");

const isMessageFunction = (
    value: unknown
): value is (values?: RaurusMessageValues) => string =>
    typeof value === "function";

/**
 * Locale-bound Raurus UI copy translator backed by Paraglide message
 * functions. Missing keys fall back to the English catalog in `@raurus/shared`.
 */
export const translator = createRaurusTranslator((key, values) => {
    const message: unknown = Reflect.get(messages, toMessageId(key));

    if (!isMessageFunction(message)) {
        return undefined;
    }

    return message(values ?? {});
});
