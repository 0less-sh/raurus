import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";

const POLL_INTERVAL_MS = 150;
const STOP_TIMEOUT_MS = 5000;
const KILL_TIMEOUT_MS = 2000;
const MAX_LOG_LENGTH = 120_000;

const sleep = async (milliseconds: number): Promise<void> => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    setTimeout(() => {
        resolve(undefined);
    }, milliseconds);
    await promise;
};

export const findWorkspaceRoot = (): string => {
    let directory = import.meta.dirname;

    while (!existsSync(path.join(directory, "pnpm-workspace.yaml"))) {
        const parent = path.dirname(directory);

        if (parent === directory) {
            throw new Error("Could not locate the Raurus workspace root.");
        }

        directory = parent;
    }

    return directory;
};

export const resolveWorkspaceBin = (name: string): string => {
    const executable = process.platform === "win32" ? `${name}.cmd` : name;

    const candidates = [
        path.join(process.cwd(), "node_modules", ".bin", executable),
        path.join(findWorkspaceRoot(), "node_modules", ".bin", executable),
    ];

    for (const candidate of candidates) {
        if (existsSync(candidate)) {
            return candidate;
        }
    }

    throw new Error(`Could not find installed binary "${name}".`);
};

export const getAvailablePort = async (): Promise<number> => {
    const server = net.createServer();
    server.unref();
    const listening = once(server, "listening");
    server.listen(0, "127.0.0.1");
    await listening;
    const address = server.address();
    const closed = once(server, "close");
    server.close();
    await closed;

    if (address === null || typeof address === "string") {
        throw new Error("Could not allocate a local test port.");
    }

    return address.port;
};

export interface StartAppServerOptions {
    cwd: string;
    command: string;
    args?: readonly string[];
    url: string;
    env?: Readonly<Record<string, string>>;
    timeoutMs?: number;
}

export interface AppServer {
    readonly url: string;
    readonly logs: () => string;
    readonly stop: () => Promise<void>;
}

const probeServer = async (url: string): Promise<boolean> => {
    try {
        const response = await fetch(url, { redirect: "manual" });
        await response.body?.cancel();

        return response.status >= 200 && response.status < 400;
    } catch {
        return false;
    }
};

const waitForReady = async (
    url: string,
    child: ReturnType<typeof spawn>,
    logs: () => string,
    timeoutMs: number
): Promise<void> => {
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
        if (child.exitCode !== null || child.signalCode !== null) {
            throw new Error(
                `App server exited before becoming ready.\n${logs()}`
            );
        }

        // oxlint-disable-next-line eslint/no-await-in-loop -- polls process readiness until timeout.
        if (await probeServer(url)) {
            return;
        }

        // oxlint-disable-next-line eslint/no-await-in-loop -- polls process readiness until timeout.
        await sleep(POLL_INTERVAL_MS);
    }

    throw new Error(`Timed out waiting for app server at ${url}.\n${logs()}`);
};

/**
 * Starts an example dev server in its own process group, waits for an HTTP
 * readiness response, and guarantees child processes are stopped on cleanup.
 */
export const startAppServer = async (
    options: StartAppServerOptions
): Promise<AppServer> => {
    const binary = resolveWorkspaceBin(options.command);
    const args = options.args ?? [];

    const child = spawn(binary, [...args], {
        cwd: options.cwd,
        detached: process.platform !== "win32",
        env: {
            ...process.env,
            FORCE_COLOR: "0",
            NO_COLOR: "1",
            ...options.env,
        },
        stdio: ["ignore", "pipe", "pipe"],
    });

    let output = "";

    const append = (chunk: Buffer): void => {
        output += chunk.toString();

        if (output.length > MAX_LOG_LENGTH) {
            output = output.slice(-MAX_LOG_LENGTH);
        }
    };

    child.stdout?.on("data", append);
    child.stderr?.on("data", append);

    const exited = Promise.withResolvers<undefined>();
    let didExit = false;

    const markExited = (): void => {
        if (didExit) {
            return;
        }

        didExit = true;
        exited.resolve(undefined);
    };

    child.once("exit", markExited);

    if (child.exitCode !== null || child.signalCode !== null) {
        markExited();
    }

    const signal = (name: NodeJS.Signals): void => {
        if (didExit) {
            return;
        }

        if (process.platform !== "win32" && child.pid !== undefined) {
            try {
                process.kill(-child.pid, name);

                return;
            } catch {
                // Fall back to signaling only the direct child below.
            }
        }

        try {
            child.kill(name);
        } catch {
            // The process may have exited between checks.
        }
    };

    let stopped = false;

    const stop = async (): Promise<void> => {
        if (stopped) {
            return;
        }

        stopped = true;

        if (didExit) {
            return;
        }

        signal("SIGTERM");

        const graceful = await Promise.race([
            exited.promise.then(() => true),
            sleep(STOP_TIMEOUT_MS).then(() => false),
        ]);

        if (!graceful) {
            signal("SIGKILL");
            await Promise.race([exited.promise, sleep(KILL_TIMEOUT_MS)]);
        }

        child.stdout?.removeAllListeners();
        child.stderr?.removeAllListeners();
    };

    try {
        await waitForReady(
            options.url,
            child,
            () => output,
            options.timeoutMs ?? 60_000
        );
    } catch (error: unknown) {
        await stop();
        throw error;
    }

    return {
        url: options.url,
        logs: () => output,
        stop,
    };
};
