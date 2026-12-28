/** Normalizes a URL pathname into a Page id using Raurus page identity rules. */
export const normalizeLocalPageId = (pathname: string): string => {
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
