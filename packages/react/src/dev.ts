/**
 * Development-mode detection that works in Vite/Vitest and server runtimes
 * without assuming Node globals exist in browser bundles.
 */
export const isDev = (): boolean => {
    const runtime = globalThis as {
        process?: { env?: { NODE_ENV?: string } };
    };

    const nodeEnv = runtime.process?.env?.NODE_ENV;

    if (typeof nodeEnv === "string") {
        return nodeEnv !== "production";
    }

    return (
        import.meta.env?.DEV === true ||
        import.meta.env?.MODE === "test" ||
        import.meta.env?.MODE === "development"
    );
};
