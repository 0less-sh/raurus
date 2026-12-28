import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
    locales: ["en", "de"],
    defaultLocale: "en",
    localePrefix: "as-needed",
    // Locale switches use explicit pagePaths hrefs; do not redirect unprefixed
    // English URLs back to German based on a persisted locale cookie.
    localeCookie: false,
});
