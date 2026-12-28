import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import net from "node:net";
import type { AddressInfo } from "node:net";
import path from "node:path";

const POLL_INTERVAL_MS = 150;
const STOP_TIMEOUT_MS = 5000;
const KILL_TIMEOUT_MS = 2000;
const MAX_LOG_LENGTH = 120_000;

const isAddressInfo = (
    address: AddressInfo | string | null
): address is AddressInfo => typeof address === "object" && address !== null;

const sleep = async (milliseconds: number) => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    setTimeout(() => {
        resolve(undefined);
    }, milliseconds);
    await promise;
};

export const findWorkspaceRoot = () => {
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

export const resolveWorkspaceBin = (name: string) => {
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

export const getAvailablePort = async () => {
    const server = net.createServer();
    server.unref();
    const listening = once(server, "listening");
    server.listen(0, "127.0.0.1");
    await listening;
    const address = server.address();
    const closed = once(server, "close");
    server.close();
    await closed;

    if (!isAddressInfo(address)) {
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

const probeServer = async (url: string) => {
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
) => {
    const { promise, resolve, reject } = Promise.withResolvers<undefined>();
    let settled = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const finish = (error?: Error) => {
        if (settled) {
            return;
        }

        settled = true;

        for (const timer of timers) {
            clearTimeout(timer);
        }

        timers.clear();

        if (error !== undefined) {
            reject(error);

            return;
        }

        resolve(undefined);
    };

    const onExit = () => {
        finish(
            new Error(`App server exited before becoming ready.\n${logs()}`)
        );
    };

    const probe = async () => {
        if (settled) {
            return;
        }

        if (await probeServer(url)) {
            finish();

            return;
        }

        if (settled) {
            return;
        }

        const retryTimer = setTimeout(() => {
            timers.delete(retryTimer);
            void probe();
        }, POLL_INTERVAL_MS);

        timers.add(retryTimer);
    };

    child.once("exit", onExit);

    const timeoutTimer = setTimeout(() => {
        finish(
            new Error(`Timed out waiting for app server at ${url}.\n${logs()}`)
        );
    }, timeoutMs);

    timers.add(timeoutTimer);

    if (child.exitCode !== null || child.signalCode !== null) {
        onExit();
    } else {
        void probe();
    }

    try {
        await promise;
    } finally {
        child.off("exit", onExit);
    }
};

/**
 * Starts an example dev server in its own process group, waits for an HTTP
 * readiness response, and guarantees child processes are stopped on cleanup.
 */
export const startAppServer = async (options: StartAppServerOptions) => {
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

    const append = (chunk: Buffer) => {
        output += chunk.toString();

        if (output.length > MAX_LOG_LENGTH) {
            output = output.slice(-MAX_LOG_LENGTH);
        }
    };

    child.stdout?.on("data", append);
    child.stderr?.on("data", append);

    const exited = Promise.withResolvers<undefined>();
    let didExit = false;

    const markExited = () => {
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

    const signal = (name: NodeJS.Signals) => {
        if (didExit) {
            return;
        }

        if (process.platform !== "win32" && child.pid !== undefined) {
            try {
                process.kill(-child.pid, name);

                return;
            } catch (error: unknown) {
                if (!(error instanceof Error)) {
                    throw error;
                }
            }
        }

        try {
            child.kill(name);
        } catch (error: unknown) {
            if (!(error instanceof Error)) {
                throw error;
            }
        }
    };

    let stopped = false;

    const stop = async () => {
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
