#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { createRaurusAuth } from "./admin";
import type { RaurusAuth } from "./admin";

const SETUP_CLAIM_ID = "raurus:setup-claim";
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const USAGE = `Usage:
  raurus-auth setup --email <email> --password <password> [--name <name>] [--database <path>]
  raurus-auth reset-password --email <email> --password <password> [--database <path>]
  raurus-auth reset-setup [--database <path>]

Environment:
  RAURUS_AUTH_DATABASE_PATH  default .data/raurus-auth.sqlite
  BETTER_AUTH_URL            default http://localhost:3000
  BETTER_AUTH_SECRET         used when Better Auth requires a secret`;

interface ParsedArguments {
    command: string | null;
    flags: Map<string, string>;
    help: boolean;
}

const parseArguments = (argv: readonly string[]): ParsedArguments => {
    const flags = new Map<string, string>();
    let command: string | null = null;
    let help = false;

    for (let index = 0; index < argv.length; index += 1) {
        const argument = argv[index];
        if (argument === undefined) {
            continue;
        }
        if (argument === "--help" || argument === "-h") {
            help = true;
            continue;
        }
        if (argument.startsWith("--")) {
            const equals = argument.indexOf("=");
            if (equals !== -1) {
                flags.set(
                    argument.slice(2, equals),
                    argument.slice(equals + 1)
                );
                continue;
            }
            const value = argv[index + 1];
            if (value === undefined || value.startsWith("--")) {
                throw new Error(`Missing value for ${argument}`);
            }
            flags.set(argument.slice(2), value);
            index += 1;
            continue;
        }
        if (command === null) {
            command = argument;
            continue;
        }
        throw new Error(`Unexpected argument: ${argument}`);
    }

    return { command, flags, help };
};

const required = (flags: Map<string, string>, name: string): string => {
    const value = flags.get(name);
    if (value === undefined || value.trim().length === 0) {
        throw new Error(`Missing required --${name}.`);
    }
    return value;
};

const normalizeEmail = (email: string): string => {
    const normalized = email.trim().toLowerCase();
    if (
        normalized.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(normalized)
    ) {
        throw new Error("Enter a valid email address.");
    }
    return normalized;
};

const validatePassword = (password: string): string => {
    if (
        password.length < MIN_PASSWORD_LENGTH ||
        password.length > MAX_PASSWORD_LENGTH
    ) {
        throw new Error(
            `Password must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`
        );
    }
    return password;
};

const openDatabase = (flags: Map<string, string>): DatabaseSync => {
    const configured =
        flags.get("database") ??
        process.env["RAURUS_AUTH_DATABASE_PATH"] ??
        ".data/raurus-auth.sqlite";
    if (configured === ":memory:") {
        return new DatabaseSync(configured);
    }
    const databasePath = path.resolve(configured);
    mkdirSync(path.dirname(databasePath), { recursive: true });
    return new DatabaseSync(databasePath);
};

interface CliContext {
    database: DatabaseSync;
    auth: RaurusAuth;
}

const createContext = async (
    flags: Map<string, string>
): Promise<CliContext> => {
    const database = openDatabase(flags);
    const baseURL = process.env["BETTER_AUTH_URL"] ?? "http://localhost:3000";
    const secret =
        process.env["BETTER_AUTH_SECRET"] ??
        "raurus-cli-local-password-reset-secret-placeholder";
    const instance = createRaurusAuth({
        database,
        baseURL,
        secret,
        path: "/_raurus",
        trustedOrigins: [baseURL],
        setupToken: "cli-unused-token",
    });
    await instance.ensureSchema();
    return { database, auth: instance };
};

const releaseSetupClaim = async (auth: CliContext["auth"]): Promise<void> => {
    const context = await auth.auth.$context;
    await Promise.resolve(
        context.internalAdapter.deleteVerificationByIdentifier(SETUP_CLAIM_ID)
    ).catch(() => false);
};

const runSetup = async (
    context: CliContext,
    flags: Map<string, string>
): Promise<void> => {
    const email = normalizeEmail(required(flags, "email"));
    const password = validatePassword(required(flags, "password"));
    const name = (flags.get("name") ?? "Owner").trim();
    if (name.length === 0 || name.length > 100) {
        throw new Error("Name must be between 1 and 100 characters.");
    }

    const authContext = await context.auth.auth.$context;
    const userCount = await authContext.internalAdapter.countTotalUsers();
    if (userCount > 0) {
        throw new Error(
            "An owner already exists. Use `reset-password` instead."
        );
    }

    const reserved = await authContext.internalAdapter.reserveVerificationValue(
        {
            identifier: SETUP_CLAIM_ID,
            value: "raurus-cli-setup",
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        }
    );
    if (!reserved) {
        throw new Error(
            "Setup is already in progress. Clear it with `raurus-auth reset-setup` if stale."
        );
    }

    let createdUserId: string | null = null;
    try {
        const passwordHash = await authContext.password.hash(password);
        const user = await authContext.internalAdapter.createUser(
            { email, name, emailVerified: true },
            { method: "email-password" }
        );
        createdUserId = user.id;
        await authContext.internalAdapter.linkAccount({
            userId: user.id,
            providerId: "credential",
            accountId: user.id,
            password: passwordHash,
        });
    } catch (error: unknown) {
        if (createdUserId !== null) {
            await Promise.resolve(
                authContext.internalAdapter.deleteUser(createdUserId)
            ).catch(() => false);
        }
        await releaseSetupClaim(context.auth);
        throw error;
    }

    await releaseSetupClaim(context.auth);
    console.log(`Created Raurus owner: ${email}`);
};

const runResetPassword = async (
    context: CliContext,
    flags: Map<string, string>
): Promise<void> => {
    const email = normalizeEmail(required(flags, "email"));
    const password = validatePassword(required(flags, "password"));
    const authContext = await context.auth.auth.$context;
    const existing = await authContext.internalAdapter.findUserByEmail(email);
    if (existing === null) {
        throw new Error(`No Raurus owner found for ${email}.`);
    }
    const account = await authContext.internalAdapter.findCredentialAccount(
        existing.user.id
    );
    if (account === null) {
        throw new Error("This owner has no password credential to reset.");
    }
    const passwordHash = await authContext.password.hash(password);
    await authContext.internalAdapter.updateAccount(account.id, {
        password: passwordHash,
    });
    await authContext.internalAdapter.deleteUserSessions(existing.user.id);
    console.log(
        `Password updated for ${email}. Existing sessions were revoked.`
    );
};

const runResetSetup = async (context: CliContext): Promise<void> => {
    await releaseSetupClaim(context.auth);
    console.log("Cleared any pending first-user setup claim.");
};

const main = async (): Promise<void> => {
    const parsed = parseArguments(process.argv.slice(2));
    if (parsed.help || parsed.command === null) {
        console.log(USAGE);
        return;
    }

    const context = await createContext(parsed.flags);
    try {
        if (parsed.command === "setup") {
            await runSetup(context, parsed.flags);
            return;
        }
        if (parsed.command === "reset-password") {
            await runResetPassword(context, parsed.flags);
            return;
        }
        if (parsed.command === "reset-setup") {
            await runResetSetup(context);
            return;
        }
        throw new Error(`Unknown command: ${parsed.command}`);
    } finally {
        context.database.close();
    }
};

await main().catch((error: unknown) => {
    console.error(
        error instanceof Error ? error.message : "Raurus auth command failed."
    );
    process.exitCode = 1;
});
