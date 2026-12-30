import { createGetUrl } from "fumadocs-core/source";

export const appName = "Raurus";
export const siteDescription =
    "Documentation for Raurus, a framework-agnostic visual editing library for React and plain HTML sites.";
export const docsRoute = "/docs";
export const docsImageRoute = "/og/docs";

const baseUrl = import.meta.env.BASE_URL ?? "/";

export const basePath = baseUrl.replace(/\/$/u, "");

export const siteUrl = (
    import.meta.env.SITE ?? "https://0less-sh.github.io"
).replace(/\/$/u, "");

export const siteOrigin = `${siteUrl}${basePath}/`;

export function withBasePath(path: string) {
    if (!basePath || !path.startsWith("/") || path.startsWith("//")) {
        return path;
    }

    if (path === basePath || path.startsWith(`${basePath}/`)) {
        return path;
    }

    return `${basePath}${path}`;
}

export function stripBasePath(pathname: string) {
    if (!basePath) {
        return pathname;
    }

    if (pathname === basePath) {
        return "/";
    }

    if (pathname.startsWith(`${basePath}/`)) {
        return pathname.slice(basePath.length);
    }

    return pathname;
}

export function absoluteUrl(path: string) {
    return `${siteUrl}${withBasePath(path)}`;
}

// Canonical HTML URLs use the trailing slash served by GitHub Pages directory
// routes. File endpoints such as `.md`, `.webp`, and `.xml` stay as-is.
export function pageUrl(path: string) {
    const normalized = path.startsWith("/") ? path : `/${path}`;

    return absoluteUrl(normalized.endsWith("/") ? normalized : `${normalized}/`);
}

export const gitConfig = {
    user: "0less-sh",
    repo: "raurus",
    branch: "main",
};

export const githubUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;

export const sourceUrl = (path: string) =>
    `${githubUrl}/blob/${gitConfig.branch}/${path}`;

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
    const segments = [...page.slugs, "image.webp"];

    return { segments, url: absoluteUrl(getImageUrl(segments, page.locale)) };
}

export function homeImageUrl() {
    return absoluteUrl("/og/home/image.webp");
}
