import { createLocaleQualifiedRaurusPagePaths } from "@raurus/core/page-paths";

import type { Locale } from "../paraglide/runtime.js";
import {
    baseLocale,
    deLocalizeUrl,
    getLocale,
    localizeUrl,
    locales,
} from "../paraglide/runtime.js";

const ORIGIN = "http://raurus.local";

const resolveLocale = (locale: string | undefined): Locale =>
    locale === "de" || locale === "en" ? locale : getLocale();

/**
 * Raurus Page id policy for the Paraglide URL patterns configured in
 * `vite.config.ts`: canonical pages are locale-qualified (`/en/about`,
 * `/de/about`) while public URLs are localized (`/about`, `/de/ueber-uns`).
 */
export const pagePaths = createLocaleQualifiedRaurusPagePaths({
    locales,
    defaultLocale: baseLocale,
    localePrefix: "as-needed",
    deLocalizePath: (pathname) =>
        deLocalizeUrl(new URL(pathname, ORIGIN)).pathname,
    localizePath: (pathname, locale) =>
        localizeUrl(new URL(pathname, ORIGIN), {
            locale: resolveLocale(locale),
        }).pathname,
});
