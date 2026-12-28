import { isString } from "./type-guards";

/**
 * Development-mode detection that works in Vite/Vitest and server runtimes
 * without assuming Node globals exist in browser bundles.
 */
export const isDev = () => {
    // SAFETY: globalThis is always present; process.env is optional in browser bundles.
    const runtime = globalThis as {
        process?: { env?: { NODE_ENV?: string } };
    };

    const nodeEnv = runtime.process?.env?.NODE_ENV;

    if (isString(nodeEnv)) {
        return nodeEnv !== "production";
    }

    return (
        import.meta.env?.DEV === true ||
        import.meta.env?.MODE === "test" ||
        import.meta.env?.MODE === "development"
    );
};
