import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vite-plus/test";

import { createSqlRepository } from "./sql";
import type { SqlDriver, SqlValue } from "./sql";
import { tursoRepository } from "./turso";
import type { ContentRepository } from "./types";

const isStringValue = (value: string | null): value is string =>
    typeof value === "string";

const sqliteDriver = () => {
    const db = new DatabaseSync(":memory:");

    const driver: SqlDriver = {
        dialect: "sqlite",
        all: async (sql, params) => {
            await Promise.resolve();
            const statement = db.prepare(sql);

            return statement.all(...params);
        },
        run: async (sql, params) => {
            await Promise.resolve();
            const statement = db.prepare(sql);
            statement.run(...params);
        },
    };

    return {
        driver,
        close: () => {
            db.close();
        },
    };
};

const seedPlaceholders = async (repository: ContentRepository) => {
    await repository.savePlaceholder("home", {
        placeholder_id: "hero",
        type: "text",
        content: "Updated",
    });
    await repository.savePlaceholder("home", {
        placeholder_id: "cover",
        type: "image",
        url: "/_raurus/api/assets/abc",
        alt: "Cover",
    });
    await repository.savePlaceholder("about", {
        placeholder_id: "heading",
        type: "link",
        link: "https://example.com",
        text: "More",
    });
};

const seedAsset = async (repository: ContentRepository) => {
    const now = new Date().toISOString();
    await repository.saveAsset({
        id: "asset-1",
        objectKey: "assets/asset-1.png",
        status: "ready",
        contentType: "image/png",
        size: 99,
        filename: "hero.png",
        pageId: "home",
        placeholderId: "cover",
        url: "/_raurus/api/assets/asset-1",
        createdAt: now,
        updatedAt: now,
    });
};

const exerciseRepository = async (repository: ContentRepository) => {
    await seedPlaceholders(repository);
    await seedAsset(repository);

    await expect(repository.listPlaceholders("home")).resolves.toHaveLength(2);
    await expect(repository.listPages()).resolves.toStrictEqual([
        { pageId: "about", placeholderCount: 1 },
        { pageId: "home", placeholderCount: 2 },
    ]);

    await repository.deletePlaceholder("home", "hero");

    await expect(repository.listPlaceholders("home")).resolves.toHaveLength(1);

    await expect(repository.getAsset("asset-1")).resolves.toMatchObject({
        status: "ready",
        size: 99,
    });
};

describe("SQL repository", () => {
    it("persists placeholders and assets on sqlite", async () => {
        const { driver, close } = sqliteDriver();

        try {
            await exerciseRepository(createSqlRepository(driver));
        } finally {
            close();
        }

        expect(true).toBeTruthy();
    });

    it("initializes the schema once across concurrent first requests", async () => {
        const { driver, close } = sqliteDriver();
        let createStatements = 0;

        const countingDriver: SqlDriver = {
            ...driver,
            run: async (sql, params) => {
                if (sql.includes("CREATE TABLE")) {
                    createStatements += 1;
                }

                await driver.run(sql, params);
            },
        };

        try {
            const repository = createSqlRepository(countingDriver);
            await Promise.all([
                repository.listPlaceholders("home"),
                repository.listPlaceholders("about"),
                repository.getAsset("missing"),
            ]);
        } finally {
            close();
        }

        expect(createStatements).toBe(4);
    });

    it("wraps a Turso-shaped client", async () => {
        const db = new DatabaseSync(":memory:");

        const client = {
            execute: async ({
                sql,
                args,
            }: {
                sql: string;
                args: readonly SqlValue[];
            }) => {
                await Promise.resolve();
                const statement = db.prepare(sql);

                if (sql.trimStart().toUpperCase().startsWith("SELECT")) {
                    return { rows: statement.all(...args) };
                }

                statement.run(...args);

                return { rows: [] };
            },
        };

        try {
            const repository = tursoRepository(client);

            await expect(
                repository.listPlaceholders("none")
            ).resolves.toStrictEqual([]);
        } finally {
            db.close();
        }
    });

    it("publishes drafts and treats matching snapshots as no-ops", async () => {
        const { driver, close } = sqliteDriver();

        try {
            const repository = createSqlRepository(driver);

            await expect(repository.publishPage("home")).resolves.toStrictEqual(
                {
                    pageId: "home",
                    placeholders: [],
                    revision: 0,
                    publishedAt: null,
                    published: false,
                }
            );

            await repository.savePlaceholder("home", {
                placeholder_id: "hero",
                type: "text",
                content: "Hello",
            });
            const first = await repository.publishPage("home");
            const { publishedAt, ...firstRest } = first;

            expect({
                ...firstRest,
                publishedAtType: isStringValue(publishedAt)
                    ? "string"
                    : "other",
            }).toStrictEqual({
                pageId: "home",
                placeholders: [
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "Hello",
                    },
                ],
                revision: 1,
                published: true,
                publishedAtType: "string",
            });

            const repeat = await repository.publishPage("home");

            expect(repeat).toStrictEqual({ ...first, published: false });
            await expect(
                repository.getPublishedPage("home")
            ).resolves.toMatchObject({
                revision: 1,
                publishedAt: first.publishedAt,
            });
        } finally {
            close();
        }
    });

    it("lists published-only pages with zero draft placeholder count", async () => {
        const { driver, close } = sqliteDriver();

        try {
            const repository = createSqlRepository(driver);
            await repository.savePlaceholder("home", {
                placeholder_id: "hero",
                type: "text",
                content: "Hello",
            });
            await repository.publishPage("home");
            await repository.deletePlaceholder("home", "hero");

            await expect(
                repository.listPlaceholders("home")
            ).resolves.toStrictEqual([]);
            await expect(repository.listPages()).resolves.toStrictEqual([
                { pageId: "home", placeholderCount: 0 },
            ]);
            await expect(
                repository.getPublishedPage("home")
            ).resolves.toMatchObject({
                pageId: "home",
                revision: 1,
                placeholders: [
                    {
                        placeholder_id: "hero",
                        type: "text",
                        content: "Hello",
                    },
                ],
            });
        } finally {
            close();
        }
    });

    it("uses postgres numbered params and conflict updates", async () => {
        const calls: { sql: string; params: readonly SqlValue[] }[] = [];

        const driver: SqlDriver = {
            dialect: "postgres",
            all: async (sql, params) => {
                await Promise.resolve();
                calls.push({ sql, params });

                return [];
            },
            run: async (sql, params) => {
                await Promise.resolve();
                calls.push({ sql, params });
            },
        };

        const repository = createSqlRepository(driver);
        await repository.savePlaceholder("home", {
            placeholder_id: "hero",
            type: "text",
            content: "x",
        });

        const insert = calls.find((call) =>
            call.sql.includes("INSERT INTO raurus_placeholders")
        );

        expect(insert?.sql).toContain("VALUES ($1, $2, $3, $4)");
        expect(insert?.sql).toContain(
            "ON CONFLICT (page_id, placeholder_id) DO UPDATE SET"
        );
        expect(insert?.params).toHaveLength(4);
    });

    it("uses mysql duplicate key updates", async () => {
        const calls: string[] = [];

        const driver: SqlDriver = {
            dialect: "mysql",
            all: async (sql) => {
                await Promise.resolve();
                calls.push(sql);

                return [];
            },
            run: async (sql) => {
                await Promise.resolve();
                calls.push(sql);
            },
        };

        const repository = createSqlRepository(driver);
        await repository.savePlaceholder("home", {
            placeholder_id: "hero",
            type: "text",
            content: "x",
        });

        const insert = calls.find((sql) =>
            sql.includes("INSERT INTO raurus_placeholders")
        );

        expect(insert).toContain("ON DUPLICATE KEY UPDATE");
    });
});
