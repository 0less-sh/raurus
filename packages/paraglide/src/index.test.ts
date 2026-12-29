// oxlint-disable vitest/max-expects -- adapter tests assert related path policy outcomes together.
import { describe, expect, it } from "vite-plus/test";

import {
    createCookieLocaleParaglideRaurusPagePaths,
    createParaglideRaurusPagePaths,
    createSharedLocaleParaglideRaurusPagePaths,
} from "./index";

const LOCALIZED_PATHS = [
    { canonical: "/about", de: "/de/ueber-uns", en: "/about" },
    {
        canonical: "/blog/:slug",
        de: "/de/neuigkeiten/:slug",
        en: "/blog/:slug",
    },
] as const;

const matchBlogPath = (pathname: string) => {
    const segments = pathname.split("/").filter(Boolean);

    if (segments.length === 2 && segments[0] === "blog") {
        return segments[1];
    }

    if (
        segments.length === 3 &&
        segments[0] === "de" &&
        segments[1] === "neuigkeiten"
    ) {
        return segments[2];
    }

    return null;
};

const createRuntime = (seenOrigins: string[] = []) => ({
    locales: ["en", "de"] as const,
    defaultLocale: "en" as const,
    deLocalizeUrl: (url: URL) => {
        seenOrigins.push(url.origin);
        const { pathname } = url;
        const slug = matchBlogPath(pathname);

        if (slug !== null) {
            return new URL(`/blog/${slug}`, url.origin);
        }

        for (const localized of LOCALIZED_PATHS) {
            if (pathname === localized.de || pathname === localized.en) {
                return new URL(localized.canonical, url.origin);
            }
        }

        if (pathname === "/de") {
            return new URL("/", url.origin);
        }

        if (pathname.startsWith("/de/")) {
            return new URL(pathname.slice(3), url.origin);
        }

        return new URL(pathname, url.origin);
    },
    localizeUrl: (url: URL, options?: { locale?: "en" | "de" }) => {
        seenOrigins.push(url.origin);
        const locale = options?.locale ?? "de";
        const slug = matchBlogPath(url.pathname);

        if (slug !== null) {
            return new URL(
                locale === "de" ? `/de/neuigkeiten/${slug}` : `/blog/${slug}`,
                url.origin
            );
        }

        const localized = LOCALIZED_PATHS.find(
            (entry) => entry.canonical === url.pathname
        );

        if (localized !== undefined) {
            return new URL(localized[locale], url.origin);
        }

        if (locale === "de") {
            return new URL(
                `/de${url.pathname === "/" ? "" : url.pathname}`,
                url.origin
            );
        }

        return new URL(url.pathname, url.origin);
    },
    getLocale: () => "de" as const,
});

describe(createParaglideRaurusPagePaths, () => {
    it("resolves localized dynamic paths into locale-qualified Page ids and links", () => {
        const originChecks: string[] = [];
        const runtime = createRuntime(originChecks);

        const paths = createParaglideRaurusPagePaths({
            ...runtime,
            basePath: "/docs",
            origin: "https://raurus.test",
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/de/ueber-uns/",
                locale: "de",
            })
        ).toBe("/de/about");
        expect(
            paths.resolvePageId({
                pathname: "/docs/about",
                locale: "en",
            })
        ).toBe("/en/about");
        expect(
            paths.resolvePageId({
                pathname: "/docs/de/neuigkeiten/hello-world",
                locale: "de",
            })
        ).toBe("/de/blog/hello-world");
        expect(
            paths.resolveHref({
                pageId: "/de/blog/hello-world",
            })
        ).toBe("/docs/de/neuigkeiten/hello-world");
        expect(
            paths.resolveHref({
                pageId: "/de/about",
                locale: "en",
            })
        ).toBe("/docs/about");
        expect(
            paths.resolveHref({
                pageId: "/about",
            })
        ).toBe("/docs/de/ueber-uns");
        expect(
            originChecks.every((origin) => origin === "https://raurus.test")
        ).toBeTruthy();
    });

    it("returns null for unsupported target locales", () => {
        const paths = createParaglideRaurusPagePaths({
            ...createRuntime(),
            basePath: "/docs",
        });

        expect(
            paths.resolveHref({ pageId: "/de/about", locale: "fr" })
        ).toBeNull();
    });
});

describe("shared and cookie Paraglide Page paths", () => {
    it("returns shared Page ids while preserving localized links", () => {
        const paths = createSharedLocaleParaglideRaurusPagePaths({
            ...createRuntime(),
            basePath: "/docs",
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/de/ueber-uns",
                locale: "de",
            })
        ).toBe("/about");
        expect(
            paths.resolvePageId({
                pathname: "/docs/about",
                locale: "en",
            })
        ).toBe("/about");
        expect(
            paths.resolveHref({
                pageId: "/about",
                locale: "de",
            })
        ).toBe("/docs/de/ueber-uns");
        expect(
            paths.resolveHref({
                pageId: "/about",
                locale: "en",
            })
        ).toBe("/docs/about");
    });

    it("isolates cookie-only locales while preserving public paths", () => {
        const paths = createCookieLocaleParaglideRaurusPagePaths({
            basePath: "/docs",
            locales: ["en", "de"],
        });

        expect(
            paths.resolvePageId({
                pathname: "/docs/pricing",
                locale: "de",
            })
        ).toBe("/de/pricing");
        expect(
            paths.resolveHref({
                pageId: "/de/pricing",
                locale: "de",
            })
        ).toBe("/docs/pricing");
    });
});
