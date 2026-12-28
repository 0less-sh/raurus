import { describe, expect, it } from "vite-plus/test";

import { d1Repository } from "./d1";
import type { D1DatabaseLike, D1PreparedStatementLike } from "./d1";
import { createMemoryRepository } from "./memory";
import { mongoRepository } from "./mongo";
import type { MongoDatabaseLike } from "./mongo";
import { postgresRepository } from "./postgres";

const selectSql = "SELECT data FROM raurus_placeholders WHERE page_id = ?";
const deleteSql = "DELETE FROM raurus_assets WHERE id = ?";

const matches = (
    doc: Record<string, unknown>,
    filter: Record<string, unknown>
): boolean =>
    Object.entries(filter).every(([key, value]) => doc[key] === value);

const createFakeMongo = (): MongoDatabaseLike => {
    const collections = new Map<string, Record<string, unknown>[]>();

    const getCollection = (name: string): Record<string, unknown>[] => {
        let collection = collections.get(name);

        if (collection === undefined) {
            collection = [];
            collections.set(name, collection);
        }

        return collection;
    };

    return {
        collection: (name) => ({
            find: (filter) => ({
                toArray: async () => {
                    await Promise.resolve();

                    return getCollection(name).filter((doc) =>
                        matches(doc, filter)
                    );
                },
            }),
            findOne: async (filter) => {
                await Promise.resolve();

                return (
                    getCollection(name).find((doc) => matches(doc, filter)) ??
                    null
                );
            },
            updateOne: async (filter, update, options) => {
                await Promise.resolve();
                const collection = getCollection(name);
                const setValue = update["$set"];

                const set =
                    typeof setValue === "object" && setValue !== null
                        ? Object.fromEntries(Object.entries(setValue))
                        : {};

                const index = collection.findIndex((doc) =>
                    matches(doc, filter)
                );

                if (index === -1) {
                    if (options?.upsert === true) {
                        collection.push({ ...filter, ...set });
                    }
                } else {
                    const existing = collection[index];

                    if (existing !== undefined) {
                        collection[index] = { ...existing, ...set };
                    }
                }

                return { acknowledged: true };
            },
            deleteOne: async (filter) => {
                await Promise.resolve();
                const collection = getCollection(name);

                const index = collection.findIndex((doc) =>
                    matches(doc, filter)
                );

                if (index !== -1) {
                    collection.splice(index, 1);
                }

                return { acknowledged: true };
            },
            createIndex: async () => {
                await Promise.resolve();

                return "index";
            },
        }),
    };
};

const collectD1Statements = async (): Promise<
    { sql: string; values: unknown[]; mode: "all" | "run" }[]
> => {
    const recorded: {
        sql: string;
        values: unknown[];
        mode: "all" | "run";
    }[] = [];

    const db: D1DatabaseLike = {
        prepare: (sql) => {
            let bound: unknown[] = [];

            const statement: D1PreparedStatementLike = {
                bind: (...values) => {
                    bound = [...values];

                    return statement;
                },
                all: async () => {
                    await Promise.resolve();
                    recorded.push({ sql, values: bound, mode: "all" });

                    return { results: [] };
                },
                run: async () => {
                    await Promise.resolve();
                    recorded.push({ sql, values: bound, mode: "run" });
                },
            };

            return statement;
        },
    };

    const repository = d1Repository(db);
    await repository.listPlaceholders("p1");
    await repository.deleteAsset("a1");

    return recorded;
};

describe(d1Repository, () => {
    it("binds params and runs statements through the binding", async () => {
        const recorded = await collectD1Statements();

        expect(recorded.find((entry) => entry.sql === selectSql)).toStrictEqual(
            {
                sql: selectSql,
                values: ["p1"],
                mode: "all",
            }
        );
        expect(recorded.at(-1)).toStrictEqual({
            sql: deleteSql,
            values: ["a1"],
            mode: "run",
        });
    });
});

describe(postgresRepository, () => {
    it("runs statements through the pool", async () => {
        const statements: { sql: string; params: readonly unknown[] }[] = [];

        const pool = {
            query: async (sql: string, params?: readonly unknown[]) => {
                await Promise.resolve();
                statements.push({ sql, params: params ?? [] });

                return { rows: [] };
            },
        };

        const repository = postgresRepository(pool);
        await repository.savePlaceholder("page", {
            placeholder_id: "hero",
            type: "text",
            content: "Hello",
        });

        const insert = statements.find((entry) =>
            entry.sql.includes("INSERT INTO raurus_placeholders")
        );

        expect(insert?.sql).toContain("ON CONFLICT");
        expect(insert?.sql).toContain("VALUES ($1, $2, $3, $4)");
        expect(insert?.params).toHaveLength(4);
    });
});

describe(mongoRepository, () => {
    it("publishes drafts and treats matching snapshots as no-ops", async () => {
        const repository = mongoRepository(createFakeMongo());

        await expect(repository.publishPage("home")).resolves.toStrictEqual({
            pageId: "home",
            placeholders: [],
            revision: 0,
            publishedAt: null,
            published: false,
        });

        await repository.savePlaceholder("home", {
            placeholder_id: "hero",
            type: "text",
            content: "Hello",
        });
        const first = await repository.publishPage("home");
        const { publishedAt, ...firstRest } = first;

        expect({
            ...firstRest,
            publishedAtType: typeof publishedAt,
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
        await expect(repository.publishPage("home")).resolves.toStrictEqual({
            ...first,
            published: false,
        });
    });

    it("lists published-only pages with zero draft placeholders", async () => {
        const repository = mongoRepository(createFakeMongo());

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
    });

    it("saves, lists, and deletes placeholders", async () => {
        const repository = mongoRepository(createFakeMongo());

        await repository.savePlaceholder("home", {
            placeholder_id: "hero",
            type: "text",
            content: "Hello",
        });
        await repository.savePlaceholder("home", {
            placeholder_id: "hero",
            type: "text",
            content: "Updated",
        });

        await expect(
            repository.listPlaceholders("home")
        ).resolves.toStrictEqual([
            {
                placeholder_id: "hero",
                type: "text",
                content: "Updated",
            },
        ]);
        await expect(repository.listPages()).resolves.toStrictEqual([
            { pageId: "home", placeholderCount: 1 },
        ]);

        await repository.deletePlaceholder("home", "hero");

        await expect(
            repository.listPlaceholders("home")
        ).resolves.toStrictEqual([]);
        await expect(repository.listPages()).resolves.toStrictEqual([]);
    });

    it("saves and deletes assets", async () => {
        const repository = mongoRepository(createFakeMongo());
        const now = new Date().toISOString();

        const asset = {
            id: "a1",
            objectKey: "assets/a1.png",
            status: "pending" as const,
            contentType: "image/png",
            size: 10,
            filename: "a.png",
            pageId: "home",
            placeholderId: "hero",
            url: null,
            createdAt: now,
            updatedAt: now,
        };

        await repository.saveAsset(asset);

        await expect(repository.getAsset("a1")).resolves.toStrictEqual(asset);

        await repository.deleteAsset("a1");

        await expect(repository.getAsset("a1")).resolves.toBeNull();
    });
});

describe(createMemoryRepository, () => {
    it("lists published-only pages with zero draft placeholders", async () => {
        const repository = createMemoryRepository();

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
    });

    it("publishes drafts and treats matching snapshots as no-ops", async () => {
        const repository = createMemoryRepository();

        await expect(repository.publishPage("home")).resolves.toStrictEqual({
            pageId: "home",
            placeholders: [],
            revision: 0,
            publishedAt: null,
            published: false,
        });

        await repository.savePlaceholder("home", {
            placeholder_id: "hero",
            type: "text",
            content: "Hello",
        });
        const first = await repository.publishPage("home");
        const { publishedAt, ...firstRest } = first;

        expect({
            ...firstRest,
            publishedAtType: typeof publishedAt,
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
        await expect(repository.publishPage("home")).resolves.toStrictEqual({
            ...first,
            published: false,
        });
        await expect(
            repository.getPublishedPage("home")
        ).resolves.toMatchObject({
            revision: 1,
            publishedAt: first.publishedAt,
        });
    });

    it("keeps pages isolated and clones stored values", async () => {
        const repository = createMemoryRepository();

        const data = {
            placeholder_id: "hero",
            type: "text" as const,
            content: "Hello",
        };

        await repository.savePlaceholder("home", data);
        data.content = "Mutated";

        await expect(
            repository.listPlaceholders("home")
        ).resolves.toStrictEqual([
            { placeholder_id: "hero", type: "text", content: "Hello" },
        ]);
        await expect(
            repository.listPlaceholders("about")
        ).resolves.toStrictEqual([]);
        await expect(repository.listPages()).resolves.toStrictEqual([
            { pageId: "home", placeholderCount: 1 },
        ]);

        await repository.deletePlaceholder("home", "hero");

        await expect(repository.listPages()).resolves.toStrictEqual([]);
        await expect(
            repository.listPlaceholders("home")
        ).resolves.toStrictEqual([]);
    });
});
