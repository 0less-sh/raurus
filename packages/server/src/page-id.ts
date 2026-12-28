/** Normalizes a URL pathname into a page id using the same rules as client `usePathname()`. */
export const normalizePageId = (pathname: string): string => {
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
