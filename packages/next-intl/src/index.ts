import {
    createLocaleQualifiedRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
    normalizePageId,
} from "@raurus/core/page-paths";
import type {
    RaurusLocalizedPagePathsOptions,
    RaurusPagePathsOptions,
} from "@raurus/core/page-paths";

import {
    compileRouteTemplate,
    matchRouteTemplate,
    renderRouteTemplate,
    splitRouteTemplate,
} from "./template";
import type { CompiledRouteTemplate } from "./template";

export type {
    RaurusHrefContext,
    RaurusLocalizedPagePathsOptions,
    RaurusLocalePrefixMode,
    RaurusPagePaths,
    RaurusPagePathsOptions,
    RaurusUrlContext,
} from "@raurus/core/page-paths";

export type NextIntlLocalePrefixMode = "always" | "as-needed" | "never";

export interface NextIntlLocalePrefixConfig {
    mode: NextIntlLocalePrefixMode;
    prefixes?: Readonly<Record<string, string | undefined>>;
}

export type NextIntlLocalePrefix =
    | NextIntlLocalePrefixMode
    | NextIntlLocalePrefixConfig;

export type NextIntlPathnames = Readonly<
    Record<string, string | Readonly<Record<string, string | undefined>>>
>;

export interface NextIntlRoutingConfig {
    /** Route config locales. */
    locales: readonly string[];
    /** Route config default locale. */
    defaultLocale: string;
    /** `always`, `as-needed`, `never`, or a config object with custom prefixes. */
    localePrefix?: NextIntlLocalePrefix;
    /** Optional next-intl localized pathname map. */
    pathnames?: NextIntlPathnames;
}

export interface NextIntlRaurusPagePathsOptions extends RaurusPagePathsOptions {
    /** Routing config returned by next-intl `defineRouting`. */
    routing: NextIntlRoutingConfig;
    /** Current locale fallback for `resolveHref` when no target locale is supplied. */
    getLocale?: () => string;
}

interface NormalizedLocalePrefix {
    mode: NextIntlLocalePrefixMode;
    prefixes: Readonly<Record<string, string | undefined>>;
}

type NextIntlPathnameEntry = NextIntlPathnames[string] | undefined;

const isStringValue = (
    value: NextIntlLocalePrefix
): value is NextIntlLocalePrefixMode => typeof value === "string";

const isLocalizedTemplateString = (
    entry: NextIntlPathnameEntry
): entry is string => typeof entry === "string";

const normalizePrefix = (prefix: string) => {
    const trimmed = prefix.trim();

    if (trimmed.length === 0 || trimmed === "/") {
        return "/";
    }

    const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    const withoutTrailingSlash = withLeadingSlash.replace(/\/+$/u, "");

    return withoutTrailingSlash.length === 0 ? "/" : withoutTrailingSlash;
};

const normalizeLocalePrefix = (
    localePrefix: NextIntlLocalePrefix | undefined
) => {
    if (localePrefix === undefined) {
        return {
            mode: "always",
            prefixes: {},
        } satisfies NormalizedLocalePrefix;
    }

    if (isStringValue(localePrefix)) {
        return {
            mode: localePrefix,
            prefixes: {},
        } satisfies NormalizedLocalePrefix;
    }

    return {
        mode: localePrefix.mode,
        prefixes: localePrefix.prefixes ?? {},
    } satisfies NormalizedLocalePrefix;
};

const segmentKind = (segment: string) => {
    if (segment.includes("[[...")) {
        return 4;
    }

    if (segment.includes("[...")) {
        return 3;
    }

    if (segment.includes("[")) {
        return 2;
    }

    return 1;
};

const compareRouteSpecificity = (left: string, right: string) => {
    const leftSegments = splitRouteTemplate(left);
    const rightSegments = splitRouteTemplate(right);
    const length = Math.max(leftSegments.length, rightSegments.length);

    for (let index = 0; index < length; index += 1) {
        const leftSegment = leftSegments[index];
        const rightSegment = rightSegments[index];

        if (leftSegment === undefined && rightSegment === undefined) {
            continue;
        }

        if (leftSegment === undefined) {
            return -1;
        }

        if (rightSegment === undefined) {
            return 1;
        }

        const leftKind = segmentKind(leftSegment);
        const rightKind = segmentKind(rightSegment);

        if (leftKind !== rightKind) {
            return leftKind - rightKind;
        }
    }

    return 0;
};

const stripPrefixOnBoundary = (pathname: string, prefix: string) => {
    if (prefix === "/") {
        return pathname;
    }

    if (pathname === prefix) {
        return "/";
    }

    if (pathname.startsWith(`${prefix}/`)) {
        const remainder = pathname.slice(prefix.length);

        return remainder.length === 0 ? "/" : remainder;
    }

    return pathname;
};

const createNextIntlMapping = (
    options: NextIntlRaurusPagePathsOptions,
    prefixOverride?: NextIntlLocalePrefix
) => {
    const { routing } = options;
    const { locales, defaultLocale, pathnames } = routing;

    const localePrefix = normalizeLocalePrefix(
        prefixOverride ?? routing.localePrefix
    );

    const sortedPathnames =
        pathnames === undefined
            ? []
            : Object.keys(pathnames).toSorted(compareRouteSpecificity);

    const templateCache = new Map<string, CompiledRouteTemplate>();

    const compile = (template: string) => {
        const cached = templateCache.get(template);

        if (cached !== undefined) {
            return cached;
        }

        const compiled = compileRouteTemplate(template);
        templateCache.set(template, compiled);

        return compiled;
    };

    const isSupportedLocale = (locale: string | undefined): locale is string =>
        locale !== undefined && locales.includes(locale);

    const localePathPrefix = (locale: string) => {
        const configured = localePrefix.prefixes[locale];

        return normalizePrefix(configured ?? `/${locale}`);
    };

    const resolveTargetLocale = (locale: string | undefined) => {
        if (isSupportedLocale(locale)) {
            return locale;
        }

        const current = options.getLocale?.();

        if (isSupportedLocale(current)) {
            return current;
        }

        return defaultLocale;
    };

    const stripLocalePrefix = (
        pathname: string,
        locale: string | undefined
    ) => {
        if (localePrefix.mode === "never") {
            return {
                detectedLocale: undefined,
                pathname,
            };
        }

        if (isSupportedLocale(locale)) {
            const stripped = stripPrefixOnBoundary(
                pathname,
                localePathPrefix(locale)
            );

            return {
                detectedLocale: stripped === pathname ? undefined : locale,
                pathname: stripped,
            };
        }

        const candidates = [...locales]
            .map((candidate) => ({
                locale: candidate,
                prefix: localePathPrefix(candidate),
            }))
            .toSorted(
                (left, right) => right.prefix.length - left.prefix.length
            );

        for (const candidate of candidates) {
            const stripped = stripPrefixOnBoundary(pathname, candidate.prefix);

            if (stripped !== pathname) {
                return {
                    detectedLocale: candidate.locale,
                    pathname: stripped,
                };
            }
        }

        return {
            detectedLocale: undefined,
            pathname,
        };
    };

    const localizedTemplate = (key: string, locale: string) => {
        if (pathnames === undefined) {
            return key;
        }

        const entry = pathnames[key];

        if (isLocalizedTemplateString(entry)) {
            return entry;
        }

        return entry?.[locale] ?? key;
    };

    const findLocalizedRoute = (
        pathname: string,
        locale: string | undefined
    ) => {
        if (pathnames === undefined) {
            return null;
        }

        let localesToTry: readonly string[] = locales;

        if (isSupportedLocale(locale)) {
            localesToTry = [locale];
        }

        for (const candidateLocale of localesToTry) {
            for (const key of sortedPathnames) {
                const template = localizedTemplate(key, candidateLocale);
                const match = matchRouteTemplate(compile(template), pathname);

                if (match !== null) {
                    return {
                        internalPath: renderRouteTemplate(key, match),
                    };
                }
            }
        }

        return null;
    };

    const findInternalRoute = (pathname: string) => {
        for (const key of sortedPathnames) {
            const match = matchRouteTemplate(compile(key), pathname);

            if (match !== null) {
                return { key, params: match };
            }
        }

        return null;
    };

    const applyLocalePrefix = (pathname: string, locale: string) => {
        const shouldPrefix =
            localePrefix.mode === "always" ||
            (localePrefix.mode === "as-needed" && locale !== defaultLocale);

        if (!shouldPrefix) {
            return pathname;
        }

        const prefix = localePathPrefix(locale);

        if (prefix === "/") {
            return pathname;
        }

        return pathname === "/"
            ? normalizePageId(prefix)
            : normalizePageId(`${prefix}${pathname}`);
    };

    return {
        deLocalizePath: (pathname: string, locale: string | undefined) => {
            const stripped = stripLocalePrefix(pathname, locale);

            const effectiveLocale = isSupportedLocale(locale)
                ? locale
                : stripped.detectedLocale;

            if (pathnames === undefined) {
                return stripped.pathname;
            }

            const localizedRoute = findLocalizedRoute(
                stripped.pathname,
                effectiveLocale
            );

            return localizedRoute === null
                ? stripped.pathname
                : normalizePageId(localizedRoute.internalPath);
        },
        localizePath: (pathname: string, locale: string | undefined) => {
            const targetLocale = resolveTargetLocale(locale);
            const internalRoute = findInternalRoute(pathname);

            const localizedPathname =
                internalRoute === null
                    ? pathname
                    : renderRouteTemplate(
                          localizedTemplate(internalRoute.key, targetLocale),
                          internalRoute.params
                      );

            return normalizePageId(
                applyLocalePrefix(localizedPathname, targetLocale)
            );
        },
    };
};

const createNextIntlPathOptions = (
    options: NextIntlRaurusPagePathsOptions,
    prefixOverride?: NextIntlLocalePrefix
) => {
    const { routing } = options;
    const mapping = createNextIntlMapping(options, prefixOverride);

    const pathOptions: RaurusLocalizedPagePathsOptions = {
        locales: routing.locales,
        defaultLocale: routing.defaultLocale,
        deLocalizePath: mapping.deLocalizePath,
        localizePath: mapping.localizePath,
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
 * Creates locale-qualified Page ids backed by next-intl routing configuration:
 * locale prefixes, custom prefixes, and localized `pathnames` map public
 * pathnames to canonical Page ids (`/${locale}${internalPath}`).
 */
export const createNextIntlRaurusPagePaths = (
    options: NextIntlRaurusPagePathsOptions
) => createLocaleQualifiedRaurusPagePaths(createNextIntlPathOptions(options));

/** Creates locale-stripped Page ids shared across next-intl locales. */
export const createSharedLocaleNextIntlRaurusPagePaths = (
    options: NextIntlRaurusPagePathsOptions
) => createSharedLocaleRaurusPagePaths(createNextIntlPathOptions(options));

/**
 * Creates locale-qualified Page ids for next-intl `localePrefix: "never"`
 * routing where public URLs carry no locale segment.
 */
export const createCookieLocaleNextIntlRaurusPagePaths = (
    options: NextIntlRaurusPagePathsOptions
) =>
    createLocaleQualifiedRaurusPagePaths(
        createNextIntlPathOptions(options, "never")
    );
