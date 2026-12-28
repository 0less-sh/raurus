/** Persisted URL prefix for an image stored as a Local asset in browser storage. */
export const LOCAL_ASSET_URL_PREFIX = "local-asset:";

const LOCAL_ASSET_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u;

export const createLocalAssetUrl = (assetId: string): string =>
    `${LOCAL_ASSET_URL_PREFIX}${assetId}`;

export const parseLocalAssetUrl = (url: string): string | null => {
    if (!url.startsWith(LOCAL_ASSET_URL_PREFIX)) {
        return null;
    }

    const assetId = url.slice(LOCAL_ASSET_URL_PREFIX.length);

    return LOCAL_ASSET_ID_PATTERN.test(assetId) ? assetId : null;
};
