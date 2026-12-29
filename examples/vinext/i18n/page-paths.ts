import { createLocaleQualifiedRaurusPagePaths } from "@raurus/core/page-paths";

import { routing } from "./routing";

/**
 * Raurus Page id policy shared by the Vinext server loader and client
 * provider: canonical pages include the locale (`/en/about`, `/de/about`),
 * while public URLs use next-intl's `as-needed` locale prefix (`/about`,
 * `/de/about`).
 */
export const pagePaths = createLocaleQualifiedRaurusPagePaths({
    locales: routing.locales,
    defaultLocale: routing.defaultLocale,
    localePrefix: "as-needed",
});
