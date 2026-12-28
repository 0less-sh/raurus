/** Persisted URL prefix for an image stored as a Browser asset in browser storage. */
export const BROWSER_ASSET_URL_PREFIX = "browser-asset:";

const BROWSER_ASSET_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u;

export const createBrowserAssetUrl = (assetId: string) =>
    `${BROWSER_ASSET_URL_PREFIX}${assetId}`;

export const parseBrowserAssetUrl = (url: string) => {
    if (!url.startsWith(BROWSER_ASSET_URL_PREFIX)) {
        return null;
    }

    const assetId = url.slice(BROWSER_ASSET_URL_PREFIX.length);

    return BROWSER_ASSET_ID_PATTERN.test(assetId) ? assetId : null;
};
