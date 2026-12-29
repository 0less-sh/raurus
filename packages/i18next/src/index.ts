import {
    createLocaleQualifiedRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
    joinLocalePageId,
    normalizePageId,
} from "@raurus/core/page-paths";
import type {
    RaurusLocalizedPagePathsOptions,
    RaurusPagePathsOptions,
} from "@raurus/core/page-paths";
import type {
    FallbackLng,
    FallbackLngObjList,
    i18n as I18nextInstance,
} from "i18next";

export type {
    RaurusHrefContext,
    RaurusLocalizedPagePathsOptions,
    RaurusLocalePrefixMode,
    RaurusPagePaths,
    RaurusPagePathsOptions,
    RaurusUrlContext,
} from "@raurus/core/page-paths";

export type I18nextLocalePrefixMode = "always" | "as-needed" | "never";

export interface I18nextRaurusPagePathsOptions extends RaurusPagePathsOptions {
    /** Initialized i18next instance whose languages and current locale drive the policy. */
    i18n: I18nextInstance;
    /** Explicit supported locale list; defaults to `i18n.options.supportedLngs` (without `cimode`). */
    locales?: readonly string[];
    /** Explicit default locale; defaults to i18next `fallbackLng`, `lng`, or the current language. */
    defaultLocale?: string;
    /**
     * Public URL locale prefix style. Defaults to `"always"`; use `"as-needed"`
     * when hiding the default locale or `"never"` for cookie-only localization.
     */
    localePrefix?: I18nextLocalePrefixMode;
    /**
     * Optional canonical path translation callback (for example, delegated to
     * framework route helpers). Receives the pathname after locale-prefix
     * removal and returns the canonical route pathname without the prefix.
     */
    deLocalizePath?: (pathname: string, locale: string | undefined) => string;
    /**
     * Optional localized path translation callback. Receives the canonical
     * route pathname and target locale and returns the localized pathname
     * without the locale prefix.
     */
    localizePath?: (pathname: string, locale: string | undefined) => string;
}

type FallbackLanguageFunction = (
    code: string
) => string | readonly string[] | FallbackLngObjList;

const isStringValue = (value: FallbackLng): value is string =>
    typeof value === "string";

const isOptionalString = (value: string | undefined): value is string =>
    typeof value === "string";

const isFunctionValue = (
    value: FallbackLng
): value is FallbackLanguageFunction => typeof value === "function";

const isFallbackLanguageMap = (
    value: FallbackLng
): value is FallbackLngObjList =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const isStringList = (value: FallbackLng): value is readonly string[] =>
    Array.isArray(value);

const uniqueStrings = (values: readonly string[]) => {
    const result: string[] = [];

    for (const value of values) {
        if (value.length > 0 && !result.includes(value)) {
            result.push(value);
        }
    }

    return result;
};

const readFallbackLocales = (
    fallbackLng: I18nextInstance["options"]["fallbackLng"]
) => {
    if (
        fallbackLng === undefined ||
        fallbackLng === false ||
        isFunctionValue(fallbackLng)
    ) {
        return [];
    }

    if (isStringValue(fallbackLng)) {
        return [fallbackLng];
    }

    if (isFallbackLanguageMap(fallbackLng)) {
        const defaultFallback = fallbackLng["default"];

        if (defaultFallback !== undefined) {
            return [...defaultFallback];
        }

        for (const value of Object.values(fallbackLng)) {
            if (value.length > 0) {
                return [...value];
            }
        }

        return [];
    }

    if (isStringList(fallbackLng)) {
        return [...fallbackLng];
    }

    return [];
};

const resolveSupportedLocales = (options: I18nextRaurusPagePathsOptions) => {
    if (options.locales !== undefined) {
        const explicit = uniqueStrings(options.locales);

        if (explicit.length > 0) {
            return explicit;
        }
    }

    const { i18n } = options;
    const { supportedLngs } = i18n.options;

    if (supportedLngs !== undefined && supportedLngs !== false) {
        const supported = uniqueStrings(
            supportedLngs.filter((locale) => locale !== "cimode")
        );

        if (supported.length > 0) {
            return supported;
        }
    }

    const stored = uniqueStrings(
        Object.keys(i18n.store.data).filter((locale) => locale !== "cimode")
    );

    if (stored.length > 0) {
        return stored;
    }

    const active = uniqueStrings(
        [i18n.resolvedLanguage, ...i18n.languages, i18n.language].filter(
            (locale): locale is string =>
                isOptionalString(locale) && locale !== "cimode"
        )
    );

    if (active.length > 0) {
        return active;
    }

    throw new Error(
        "@raurus/i18next requires i18next supportedLngs, configured resources, or an explicit locales option."
    );
};

const resolveDefaultLocale = (
    options: I18nextRaurusPagePathsOptions,
    locales: readonly string[]
) => {
    if (options.defaultLocale !== undefined) {
        return options.defaultLocale;
    }

    const { i18n } = options;
    const fallbackCandidates = readFallbackLocales(i18n.options.fallbackLng);

    const configuredLanguage = isOptionalString(i18n.options.lng)
        ? i18n.options.lng
        : undefined;

    const activeLanguage =
        i18n.resolvedLanguage ?? i18n.languages[0] ?? i18n.language;

    const candidates = [
        ...fallbackCandidates,
        configuredLanguage,
        activeLanguage,
    ];

    for (const candidate of candidates) {
        if (
            isOptionalString(candidate) &&
            candidate.length > 0 &&
            locales.includes(candidate)
        ) {
            return candidate;
        }
    }

    return locales[0] ?? activeLanguage;
};

const readCurrentLocale = (i18n: I18nextInstance, locales: readonly string[]) =>
    [i18n.resolvedLanguage, ...i18n.languages, i18n.language].find(
        (candidate) =>
            isOptionalString(candidate) && locales.includes(candidate)
    );

const stripLocalePrefix = (
    pathname: string,
    locale: string | undefined,
    mode: I18nextLocalePrefixMode,
    locales: readonly string[]
) => {
    if (mode === "never" || pathname === "/") {
        return {
            detectedLocale: undefined,
            pathname,
        };
    }

    const normalizedPathname = normalizePageId(pathname);

    const firstSegment =
        normalizedPathname === "/"
            ? ""
            : (normalizedPathname.slice(1).split("/")[0] ?? "");

    const matchesLocale =
        firstSegment.length > 0 &&
        (firstSegment === locale || locales.includes(firstSegment));

    if (!matchesLocale) {
        return {
            detectedLocale: undefined,
            pathname: normalizedPathname,
        };
    }

    const remainder = normalizedPathname.slice(firstSegment.length + 1);

    return {
        detectedLocale: firstSegment,
        pathname: remainder.length === 0 ? "/" : remainder,
    };
};

const createI18nextPathOptions = (
    options: I18nextRaurusPagePathsOptions,
    prefixModeOverride?: I18nextLocalePrefixMode
) => {
    const { i18n } = options;
    const locales = resolveSupportedLocales(options);
    const defaultLocale = resolveDefaultLocale(options, locales);
    const localePrefix = prefixModeOverride ?? options.localePrefix ?? "always";

    const resolveTargetLocale = (locale: string | undefined) => {
        if (locale !== undefined && locales.includes(locale)) {
            return locale;
        }

        return readCurrentLocale(i18n, locales) ?? defaultLocale;
    };

    const applyLocalePrefix = (pathname: string, locale: string) => {
        const shouldPrefix =
            localePrefix === "always" ||
            (localePrefix === "as-needed" && locale !== defaultLocale);

        return shouldPrefix
            ? joinLocalePageId(locale, pathname)
            : normalizePageId(pathname);
    };

    const pathOptions: RaurusLocalizedPagePathsOptions = {
        locales,
        defaultLocale,
        deLocalizePath: (pathname, locale) => {
            const stripped = stripLocalePrefix(
                pathname,
                locale,
                localePrefix,
                locales
            );

            const effectiveLocale =
                locale !== undefined && locales.includes(locale)
                    ? locale
                    : (stripped.detectedLocale ?? locale);

            const translated =
                options.deLocalizePath?.(stripped.pathname, effectiveLocale) ??
                stripped.pathname;

            return normalizePageId(translated);
        },
        localizePath: (pathname, locale) => {
            const targetLocale = resolveTargetLocale(locale);

            const translated =
                options.localizePath?.(pathname, targetLocale) ?? pathname;

            return normalizePageId(applyLocalePrefix(translated, targetLocale));
        },
    };

    if (options.basePath !== undefined) {
        pathOptions.basePath = options.basePath;
    }

    if (options.rewrites !== undefined) {
        pathOptions.rewrites = options.rewrites;
    }

    return pathOptions;
};

/**
 * Creates locale-qualified Page ids from an i18next instance. Page ids stay
 * canonical `/${locale}${pathname}` routes while `resolveHref` applies the
 * selected locale-prefix mode and optional framework path-translation hooks.
 */
export const createI18nextRaurusPagePaths = (
    options: I18nextRaurusPagePathsOptions
) => createLocaleQualifiedRaurusPagePaths(createI18nextPathOptions(options));

/** Creates locale-stripped Page ids shared across i18next languages. */
export const createSharedLocaleI18nextRaurusPagePaths = (
    options: I18nextRaurusPagePathsOptions
) => createSharedLocaleRaurusPagePaths(createI18nextPathOptions(options));

/**
 * Creates locale-qualified Page ids for cookie-only i18next setups where
 * public URLs carry no locale segment.
 */
export const createCookieLocaleI18nextRaurusPagePaths = (
    options: I18nextRaurusPagePathsOptions
) =>
    createLocaleQualifiedRaurusPagePaths(
        createI18nextPathOptions(options, "never")
    );
