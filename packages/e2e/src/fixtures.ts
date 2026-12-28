import { existsSync } from "node:fs";
import path from "node:path";

export const E2E_FIXTURES = [
    "cover.png",
    "replacement.png",
    "disallowed.svg",
] as const;

export type E2EFixture = (typeof E2E_FIXTURES)[number];

const findFixturesDirectory = (): string => {
    let directory = import.meta.dirname;

    while (!existsSync(path.join(directory, "fixtures", "cover.png"))) {
        const parent = path.dirname(directory);

        if (parent === directory) {
            throw new Error("Could not locate @raurus/e2e fixtures.");
        }

        directory = parent;
    }

    return path.join(directory, "fixtures");
};

export const e2eFixturePath = (name: E2EFixture): string =>
    path.join(findFixturesDirectory(), name);
