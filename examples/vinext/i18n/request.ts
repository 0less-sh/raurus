import { hasLocale } from "next-intl";

import { routing } from "./routing";

/**
 * next-intl's `getRequestConfig` is an identity helper in its runtime; exporting
 * the config function directly avoids a circular import between the request
 * config module and `next-intl/server` in Vinext's RSC worker graph.
 */
export default async function requestConfig({
    requestLocale,
}: {
    requestLocale: Promise<string | undefined>;
}) {
    const requested = await requestLocale;
    const locale = hasLocale(routing.locales, requested)
        ? requested
        : routing.defaultLocale;

    return {
        locale,
        messages: (await import(`../messages/${locale}.json`)).default,
    };
}
