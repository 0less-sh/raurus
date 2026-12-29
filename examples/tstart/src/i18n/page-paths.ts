import { createParaglideRaurusPagePaths } from "@raurus/paraglide";

import {
    baseLocale,
    deLocalizeUrl,
    getLocale,
    localizeUrl,
    locales,
} from "../paraglide/runtime.js";

/**
 * Raurus Page id policy for the Paraglide URL patterns configured in
 * `vite.config.ts`: canonical pages are locale-qualified (`/en/about`,
 * `/de/about`) while public URLs are localized (`/about`, `/de/ueber-uns`).
 */
export const pagePaths = createParaglideRaurusPagePaths({
    locales,
    defaultLocale: baseLocale,
    deLocalizeUrl,
    localizeUrl,
    getLocale,
});
