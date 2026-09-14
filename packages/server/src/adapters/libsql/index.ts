import type { Config } from "@libsql/client";
import { createClient } from "@libsql/client";
import { METADATA_TYPES } from "@raurus/contract";

import { AdapterError } from "@/core/errors";
import type { RaurusMetadataWithPath, RuntimeDatabaseAdapter, RuntimeDatabaseAdapterBaseConfig } from "@/core/types";
import { getLogger } from "@/logger";

const log = getLogger("server", "libsql");

export interface LibsqlDatabaseAdapterConfig extends RuntimeDatabaseAdapterBaseConfig {
    /**
     * libsql `createClient` config.
     */
    config: Config;
}

const CREATE_TABLE_STATEMENT = `
    CREATE TABLE IF NOT EXISTS raurus_placeholders (
        placeholder_id TEXT NOT NULL,
        pathname TEXT NOT NULL,
        type TEXT NOT NULL,
        asset_key TEXT,
        text_content TEXT,
        link_url TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (placeholder_id, pathname)
    )
`;

interface PlaceholderRow {
    placeholder_id: string;
    pathname: string;
    type: string;
    asset_key: string | null;
    text_content: string | null;
    link_url: string | null;
}

function toMetadata(row: PlaceholderRow): RaurusMetadataWithPath | null {
    if (row.type === METADATA_TYPES.TEXT) {
        return {
            placeholderId: row.placeholder_id,
            pathname: row.pathname,
            type: METADATA_TYPES.TEXT,
            text: row.text_content ?? "",
        };
    }
    if (row.type === METADATA_TYPES.LINK) {
        return {
            placeholderId: row.placeholder_id,
            pathname: row.pathname,
            type: METADATA_TYPES.LINK,
            text: row.text_content ?? "",
            link: row.link_url ?? "",
        };
    }
    if (row.type === METADATA_TYPES.PHOTO) {
        return {
            placeholderId: row.placeholder_id,
            pathname: row.pathname,
            type: METADATA_TYPES.PHOTO,
            assetKey: row.asset_key ?? "",
        };
    }
    return null;
}

export function libSqlDatabaseAdapter({ config }: LibsqlDatabaseAdapterConfig): RuntimeDatabaseAdapter {
    const client = createClient(config);
    let closed = false;

    const throwIfClosed = (method: string): void => {
        if (closed) {
            throw new AdapterError("CONFIGURATION", `libsql adapter is closed (called ${method} after close())`);
        }
    };

    return {
        id: "libsql-database-adapter",

        async init() {
            throwIfClosed("init()");
            log.info("Initializing libsql database adapter");
            try {
                // CREATE TABLE IF NOT EXISTS is idempotent — no sentinel needed.
                await client.execute(CREATE_TABLE_STATEMENT);
            } catch (error) {
                throw new AdapterError("CONNECTION", "Failed to initialize libsql schema", { cause: error });
            }
            log.info("libsql database adapter initialized");
        },

        async close() {
            closed = true;
            log.info("Closing libsql database adapter");
            client.close();
        },

        async checkConnection() {
            throwIfClosed("checkConnection()");
            try {
                await client.execute("SELECT 1");
            } catch (error) {
                throw new AdapterError("CONNECTION", "libsql connection check failed", { cause: error });
            }
        },

        async upsertContentMetadata(placeholderId, pathname, payload) {
            throwIfClosed("upsertContentMetadata()");
            let assetKey: string | null = null;
            let textContent: string | null = null;
            let linkUrl: string | null = null;

            if (payload.type === METADATA_TYPES.PHOTO) {
                ({ assetKey } = payload);
            } else if (payload.type === METADATA_TYPES.TEXT) {
                ({ text: textContent } = payload);
            } else {
                ({ text: textContent, link: linkUrl } = payload);
            }

            try {
                await client.execute(
                    `INSERT INTO raurus_placeholders (placeholder_id, pathname, type, asset_key, text_content, link_url, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
                     ON CONFLICT(placeholder_id, pathname) DO UPDATE SET
                        type = excluded.type,
                        asset_key = excluded.asset_key,
                        text_content = excluded.text_content,
                        link_url = excluded.link_url,
                        updated_at = datetime('now')`,
                    [placeholderId, pathname, payload.type, assetKey, textContent, linkUrl]
                );
            } catch (error) {
                throw new AdapterError("UPSTREAM", "Failed to upsert content metadata", { cause: error });
            }
        },

        async listContentMetadataByPath(pathname) {
            throwIfClosed("listContentMetadataByPath()");
            try {
                const result = await client.execute(
                    `SELECT placeholder_id, pathname, type, asset_key, text_content, link_url
                     FROM raurus_placeholders WHERE pathname = ?`,
                    [pathname]
                );
                const data: RaurusMetadataWithPath[] = [];
                for (const row of result.rows as unknown as PlaceholderRow[]) {
                    const metadata = toMetadata(row);
                    if (metadata) {
                        data.push(metadata);
                    } else {
                        log.warning("Skipping placeholder row with unknown type", { type: row.type });
                    }
                }
                return data;
            } catch (error) {
                if (error instanceof AdapterError) {
                    throw error;
                }
                throw new AdapterError("UPSTREAM", "Failed to list content metadata", { cause: error });
            }
        },
    };
}
