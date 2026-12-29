/**
 * Normalizes a URL pathname into a Page id using Raurus Page identity rules.
 * Existing callers rely on query/hash segments being preserved here; the
 * `RaurusPagePaths` resolver strips query/hash before calling this function.
 */
export const normalizePageId = (pathname: string) => {
    let decoded = pathname;

    try {
        decoded = decodeURI(pathname);
    } catch {
        decoded = pathname;
    }

    const prefixed = decoded.startsWith("/") ? decoded : `/${decoded}`;
    const trimmed = prefixed.replace(/\/+$/u, "");

    return trimmed.length === 0 ? "/" : trimmed;
};

const URL_SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//u;

/** Removes the query string and hash from a path or href. */
export const stripRaurusQueryAndHash = (value: string) => {
    let end = value.length;
    const queryIndex = value.indexOf("?");

    if (queryIndex !== -1 && queryIndex < end) {
        end = queryIndex;
    }

    const hashIndex = value.indexOf("#");

    if (hashIndex !== -1 && hashIndex < end) {
        end = hashIndex;
    }

    return value.slice(0, end);
};

/**
 * Returns the pathname part of a browser path or href. Absolute URLs are
 * parsed so their origin and query/hash are excluded.
 */
export const getRaurusPathname = (value: string) => {
    if (URL_SCHEME_PATTERN.test(value)) {
        try {
            return new URL(value).pathname;
        } catch {
            return stripRaurusQueryAndHash(value);
        }
    }

    return stripRaurusQueryAndHash(value);
};

/** Normalizes a deployment `basePath` to a root-prefixed path without trailing slashes. */
export const normalizeBasePath = (basePath: string | undefined) => {
    if (basePath === undefined) {
        return "/";
    }

    const trimmed = stripRaurusQueryAndHash(basePath).trim();

    if (trimmed.length === 0) {
        return "/";
    }

    const withoutEdges = trimmed.replaceAll(/^\/+|\/+$/gu, "");

    return withoutEdges.length === 0 ? "/" : `/${withoutEdges}`;
};

/** Removes a deployment `basePath` on a segment boundary when present. */
export const stripBasePath = (
    rawPathname: string,
    basePath: string | undefined
) => {
    const normalizedBase = normalizeBasePath(basePath);
    const pathname = stripRaurusQueryAndHash(rawPathname);

    if (normalizedBase === "/") {
        return pathname;
    }

    if (pathname === normalizedBase) {
        return "/";
    }

    if (pathname.startsWith(`${normalizedBase}/`)) {
        const remainder = pathname.slice(normalizedBase.length);

        return remainder.length === 0 ? "/" : remainder;
    }

    return pathname;
};

/** Adds a deployment `basePath` to a root-relative pathname. */
export const withBasePath = (
    pathname: string,
    basePath: string | undefined
) => {
    const normalizedBase = normalizeBasePath(basePath);
    const normalizedPath = normalizePageId(getRaurusPathname(pathname));

    if (normalizedBase === "/") {
        return normalizedPath;
    }

    if (
        normalizedPath === normalizedBase ||
        normalizedPath.startsWith(`${normalizedBase}/`)
    ) {
        return normalizedPath;
    }

    return normalizedPath === "/"
        ? normalizedBase
        : `${normalizedBase}${normalizedPath}`;
};

export interface RaurusUrlContext {
    /**
     * Browser-facing pathname, or a browser href whose query/hash are ignored.
     * It may include a deployment `basePath` and locale prefix.
     */
    pathname: string;
    /** Locale resolved by the application's i18n runtime. */
    locale?: string;
}

export interface RaurusHrefContext {
    /** Canonical Page id. */
    pageId: string;
    /** Target locale; defaults to the locale encoded in the Page id when known. */
    locale?: string;
}

export interface RaurusPagePaths {
    /**
     * Pure, isomorphic Page identity policy. Must return the same Page id for
     * the same input on the server, client, and Browser editing.
     */
    resolvePageId: (input: RaurusUrlContext) => string;
    /**
     * Resolves a canonical Page id and optional locale back to a
     * browser-facing pathname including `basePath`. Returns `null` when the
     * mapping is unknown.
     */
    resolveHref: (input: RaurusHrefContext) => string | null;
}

export interface RaurusPagePathsOptions {
    /** Deployment base path excluded from Page ids and added to hrefs. */
    basePath?: string;
    /**
     * Public-path to canonical-path aliases (exact matches after basePath
     * removal and normalization). The destination path becomes the Page id.
     */
    rewrites?: Readonly<Record<string, string>>;
}

export type RaurusLocalePrefixMode = "always" | "as-needed";

export interface RaurusLocalizedPagePathsOptions extends RaurusPagePathsOptions {
    /** Supported locale segments. When provided, unknown target locales return `null` from `resolveHref`. */
    locales?: readonly string[];
    /** Default locale omitted from public paths when `localePrefix` is `"as-needed"`. */
    defaultLocale?: string;
    /** Whether localized public paths include a locale prefix. Defaults to `"always"`. */
    localePrefix?: RaurusLocalePrefixMode;
    /**
     * Converts a browser-facing public pathname (already excluding `basePath`)
     * to an internal canonical route pathname.
     */
    deLocalizePath?: (pathname: string, locale: string | undefined) => string;
    /**
     * Converts an internal canonical route pathname to a browser-facing public
     * pathname (excluding `basePath`).
     */
    localizePath?: (pathname: string, locale: string | undefined) => string;
}

const compileRewrites = (
    rewrites: Readonly<Record<string, string>> | undefined,
    basePath: string | undefined
) => {
    const map = new Map<string, string>();

    for (const [from, to] of Object.entries(rewrites ?? {})) {
        const normalizedFrom = normalizePageId(
            stripBasePath(getRaurusPathname(from), basePath)
        );

        const normalizedTo = normalizePageId(
            stripBasePath(getRaurusPathname(to), basePath)
        );

        map.set(normalizedFrom, normalizedTo);
    }

    return map;
};

const firstPathSegment = (pathname: string) => {
    if (pathname === "/") {
        return "";
    }

    const [first = ""] = pathname.slice(1).split("/");

    return first;
};

const removeFirstSegment = (pathname: string, segment: string) => {
    const remainder = pathname.slice(segment.length + 1);

    if (remainder.length === 0 || remainder === "/") {
        return "/";
    }

    return remainder.startsWith("/") ? remainder : `/${remainder}`;
};

const localeMatchesSegment = (
    segment: string,
    locale: string | undefined,
    locales: readonly string[] | undefined
) => {
    if (segment.length === 0) {
        return false;
    }

    if (locale !== undefined && segment === locale) {
        return true;
    }

    return locales?.includes(segment) === true;
};

const stripLocalePrefix = (
    pathname: string,
    locale: string | undefined,
    locales: readonly string[] | undefined
) => {
    const segment = firstPathSegment(pathname);

    return localeMatchesSegment(segment, locale, locales)
        ? removeFirstSegment(pathname, segment)
        : pathname;
};

export const joinLocalePageId = (locale: string, pathname: string) => {
    const normalizedLocale = locale.replaceAll(/^\/+|\/+$/gu, "");
    const normalizedPath = normalizePageId(getRaurusPathname(pathname));

    if (normalizedLocale.length === 0) {
        return normalizedPath;
    }

    return normalizedPath === "/"
        ? `/${normalizedLocale}`
        : `/${normalizedLocale}${normalizedPath}`;
};

const splitLocalePageId = (
    pageId: string,
    locale: string | undefined,
    locales: readonly string[] | undefined
) => {
    const normalized = normalizePageId(getRaurusPathname(pageId));
    const segment = firstPathSegment(normalized);

    if (!localeMatchesSegment(segment, locale, locales)) {
        return { locale: undefined, path: normalized };
    }

    return {
        locale: segment,
        path: removeFirstSegment(normalized, segment),
    };
};

const prefixLocalePath = (
    pathname: string,
    locale: string | undefined,
    options: {
        defaultLocale: string | undefined;
        localePrefix: RaurusLocalePrefixMode;
    }
) => {
    if (locale === undefined || locale.length === 0) {
        return pathname;
    }

    const usePrefix =
        options.localePrefix === "always" || locale !== options.defaultLocale;

    return usePrefix ? joinLocalePageId(locale, pathname) : pathname;
};

/**
 * Creates the default Page path policy preserving concrete path-based Page
 * ids while handling deployment `basePath` stripping/addition and public-path
 * alias rewrites.
 */
export const createRaurusPagePaths: (
    options?: RaurusPagePathsOptions
) => RaurusPagePaths = (options = {}) => {
    const basePath = normalizeBasePath(options.basePath);
    const rewrites = compileRewrites(options.rewrites, basePath);

    return {
        resolvePageId: ({ pathname }) => {
            const stripped = stripBasePath(
                getRaurusPathname(pathname),
                basePath
            );

            const normalized = normalizePageId(stripped);

            return rewrites.get(normalized) ?? normalized;
        },
        resolveHref: ({ pageId }) => {
            if (pageId.trim().length === 0) {
                return null;
            }

            const normalized = normalizePageId(getRaurusPathname(pageId));
            const canonical = rewrites.get(normalized) ?? normalized;

            return withBasePath(canonical, basePath);
        },
    };
};

/**
 * Creates locale-qualified Page ids: each locale's canonical route is a
 * distinct Page (`/${locale}${canonicalPath}`), independent of the localized
 * public URL spelling. Public paths map through optional `deLocalizePath` /
 * `localizePath` callbacks (or a default locale prefix).
 */
export const createLocaleQualifiedRaurusPagePaths: (
    options?: RaurusLocalizedPagePathsOptions
) => RaurusPagePaths = (options = {}) => {
    const basePath = normalizeBasePath(options.basePath);
    const rewrites = compileRewrites(options.rewrites, basePath);
    const localePrefix = options.localePrefix ?? "always";

    return {
        resolvePageId: ({ pathname, locale }) => {
            const publicPath = normalizePageId(
                stripBasePath(getRaurusPathname(pathname), basePath)
            );

            const canonicalInput =
                options.deLocalizePath === undefined
                    ? stripLocalePrefix(publicPath, locale, options.locales)
                    : options.deLocalizePath(publicPath, locale);

            const canonical = normalizePageId(canonicalInput);
            const rewritten = rewrites.get(canonical) ?? canonical;

            return locale === undefined
                ? rewritten
                : joinLocalePageId(locale, rewritten);
        },
        resolveHref: ({ pageId, locale }) => {
            if (pageId.trim().length === 0) {
                return null;
            }

            const split = splitLocalePageId(pageId, locale, options.locales);
            const targetLocale = locale ?? split.locale;

            if (
                targetLocale !== undefined &&
                options.locales !== undefined &&
                !options.locales.includes(targetLocale)
            ) {
                return null;
            }

            const publicPath =
                options.localizePath === undefined
                    ? prefixLocalePath(split.path, targetLocale, {
                          defaultLocale: options.defaultLocale,
                          localePrefix,
                      })
                    : options.localizePath(split.path, targetLocale);

            return withBasePath(publicPath, basePath);
        },
    };
};

/**
 * Creates shared-locale Page ids: every locale URL maps to the same
 * locale-stripped canonical Page id, so stored overrides are shared while
 * `resolveHref` still produces localized browser paths.
 */
export const createSharedLocaleRaurusPagePaths: (
    options?: RaurusLocalizedPagePathsOptions
) => RaurusPagePaths = (options = {}) => {
    const basePath = normalizeBasePath(options.basePath);
    const rewrites = compileRewrites(options.rewrites, basePath);
    const localePrefix = options.localePrefix ?? "always";

    return {
        resolvePageId: ({ pathname, locale }) => {
            const publicPath = normalizePageId(
                stripBasePath(getRaurusPathname(pathname), basePath)
            );

            const canonicalInput =
                options.deLocalizePath === undefined
                    ? stripLocalePrefix(publicPath, locale, options.locales)
                    : options.deLocalizePath(publicPath, locale);

            const canonical = normalizePageId(canonicalInput);

            return rewrites.get(canonical) ?? canonical;
        },
        resolveHref: ({ pageId, locale }) => {
            if (pageId.trim().length === 0) {
                return null;
            }

            if (
                locale !== undefined &&
                options.locales !== undefined &&
                !options.locales.includes(locale)
            ) {
                return null;
            }

            const canonical = normalizePageId(
                stripBasePath(getRaurusPathname(pageId), basePath)
            );

            const publicPath =
                options.localizePath === undefined
                    ? prefixLocalePath(canonical, locale, {
                          defaultLocale: options.defaultLocale,
                          localePrefix,
                      })
                    : options.localizePath(canonical, locale);

            return withBasePath(publicPath, basePath);
        },
    };
};

/**
 * Creates locale-qualified Page ids for cookie-only localization where the
 * public URL has no locale segment. Page identity still isolates locales.
 */
export const createCookieLocaleRaurusPagePaths: (
    options?: RaurusLocalizedPagePathsOptions
) => RaurusPagePaths = (options = {}) => {
    const basePath = normalizeBasePath(options.basePath);
    const rewrites = compileRewrites(options.rewrites, basePath);

    return {
        resolvePageId: ({ pathname, locale }) => {
            const canonical = normalizePageId(
                stripBasePath(getRaurusPathname(pathname), basePath)
            );

            const rewritten = rewrites.get(canonical) ?? canonical;

            return locale === undefined
                ? rewritten
                : joinLocalePageId(locale, rewritten);
        },
        resolveHref: ({ pageId, locale }) => {
            if (pageId.trim().length === 0) {
                return null;
            }

            const split = splitLocalePageId(pageId, locale, options.locales);

            return withBasePath(split.path, basePath);
        },
    };
};
