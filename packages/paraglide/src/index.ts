import {
    createCookieLocaleRaurusPagePaths,
    createLocaleQualifiedRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
} from "@raurus/core/page-paths";
import type {
    RaurusLocalizedPagePathsOptions,
    RaurusPagePathsOptions,
} from "@raurus/core/page-paths";

const DEFAULT_PARAGLIDE_ORIGIN = "http://raurus.local";

export type {
    RaurusHrefContext,
    RaurusLocalizedPagePathsOptions,
    RaurusLocalePrefixMode,
    RaurusPagePaths,
    RaurusPagePathsOptions,
    RaurusUrlContext,
} from "@raurus/core/page-paths";

export interface ParaglideRaurusPagePathsOptions<
    TLocale extends string = string,
> extends RaurusPagePathsOptions {
    /** Supported locales from the generated Paraglide runtime. */
    locales: readonly TLocale[];
    /** Base/default locale from the generated Paraglide runtime. */
    defaultLocale: TLocale;
    /** Generated Paraglide helper converting a public URL to its canonical route URL. */
    deLocalizeUrl: (url: URL) => URL;
    /** Generated Paraglide helper localizing a canonical route URL for a target locale. */
    localizeUrl: (url: URL, options?: { locale?: TLocale }) => URL;
    /** Generated `getLocale` helper used when `resolveHref` omits a locale. */
    getLocale?: () => TLocale;
    /** Origin used for Paraglide URL inputs; defaults to `http://raurus.local`. */
    origin?: string;
}

export interface ParaglideCookieRaurusPagePathsOptions extends RaurusPagePathsOptions {
    /** Supported locales from the generated Paraglide runtime. */
    locales: readonly string[];
}

const createParaglideLocalizedOptions = <TLocale extends string>(
    options: ParaglideRaurusPagePathsOptions<TLocale>
) => {
    const origin = options.origin ?? DEFAULT_PARAGLIDE_ORIGIN;

    const resolveLocale = (locale: string | undefined) => {
        const matchedLocale =
            locale === undefined
                ? undefined
                : options.locales.find((candidate) => candidate === locale);

        if (matchedLocale !== undefined) {
            return matchedLocale;
        }

        const current = options.getLocale?.();

        if (current !== undefined && options.locales.includes(current)) {
            return current;
        }

        return options.defaultLocale;
    };

    const localizedOptions: RaurusLocalizedPagePathsOptions = {
        locales: options.locales,
        defaultLocale: options.defaultLocale,
        deLocalizePath: (pathname) =>
            options.deLocalizeUrl(new URL(pathname, origin)).pathname,
        localizePath: (pathname, locale) =>
            options.localizeUrl(new URL(pathname, origin), {
                locale: resolveLocale(locale),
            }).pathname,
    };

    if (options.basePath !== undefined) {
        localizedOptions.basePath = options.basePath;
    }

    if (options.rewrites !== undefined) {
        localizedOptions.rewrites = options.rewrites;
    }

    return localizedOptions;
};

/**
 * Creates locale-qualified Page ids for Paraglide JS routing. Page ids are
 * canonical `/${locale}${canonicalPath}` routes while `resolveHref` uses the
 * app's generated Paraglide `localizeUrl` patterns.
 */
export const createParaglideRaurusPagePaths = <TLocale extends string = string>(
    options: ParaglideRaurusPagePathsOptions<TLocale>
) =>
    createLocaleQualifiedRaurusPagePaths(
        createParaglideLocalizedOptions(options)
    );

/** Creates locale-stripped Page ids shared across Paraglide locales. */
export const createSharedLocaleParaglideRaurusPagePaths = <
    TLocale extends string = string,
>(
    options: ParaglideRaurusPagePathsOptions<TLocale>
) =>
    createSharedLocaleRaurusPagePaths(createParaglideLocalizedOptions(options));

/** Creates locale-qualified Page ids for cookie-only Paraglide localization. */
export const createCookieLocaleParaglideRaurusPagePaths = (
    options: ParaglideCookieRaurusPagePathsOptions
) => {
    const localizedOptions: RaurusLocalizedPagePathsOptions = {
        locales: options.locales,
    };

    if (options.basePath !== undefined) {
        localizedOptions.basePath = options.basePath;
    }

    if (options.rewrites !== undefined) {
        localizedOptions.rewrites = options.rewrites;
    }

    return createCookieLocaleRaurusPagePaths(localizedOptions);
};
