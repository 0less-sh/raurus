import { SAVE_STATUS_ENUM } from "@raurus/core";
import type {
    Data,
    ImageResolver,
    PublishHandler,
    RaurusOptions,
    SaveHandler,
    SaveStatus,
} from "@raurus/core";

import { createBrowserRaurusController } from "./browser-raurus-controller";
import { DEFAULT_BROWSER_DRAWER_HINT } from "./constants";
import { resolveBrowserPageId } from "./resolve-page-id";
import type {
    BrowserRaurusBinding,
    BrowserRaurusBindingOptions,
    BrowserRaurusBindingSnapshot,
    BrowserRaurusController,
    BrowserRaurusControllerOptions,
    BrowserRaurusState,
} from "./types";

const EMPTY_PLACEHOLDERS = new Map<string, Data>();

interface BindingState {
    loading: boolean;
    placeholders: Map<string, Data> | null;
    pageId: string;
    saveStatus: SaveStatus;
    hasUnpublishedDraft: boolean;
    publishable: boolean;
}

interface ControllerInputs {
    pageId: string;
    store: BrowserRaurusBindingOptions["store"];
    databaseName: string | undefined;
    indexedDB: IDBFactory | undefined;
    debounceMs: number | undefined;
    maxAssetBytes: number | undefined;
    allowedImageTypes: readonly string[] | undefined;
}

interface ControllerRun {
    controller: BrowserRaurusController;
    gate: { active: boolean };
    disposeTask: Promise<void> | null;
    initTask: Promise<void>;
}

const sameImageTypes = (
    left: readonly string[] | undefined,
    right: readonly string[] | undefined
) => {
    if (left === right) {
        return true;
    }

    if (left === undefined || right === undefined) {
        return false;
    }

    return (
        left.length === right.length &&
        left.every((value, index) => Object.is(value, right[index]))
    );
};

const sameInputs = (left: ControllerInputs, right: ControllerInputs) =>
    left.pageId === right.pageId &&
    Object.is(left.store, right.store) &&
    left.databaseName === right.databaseName &&
    Object.is(left.indexedDB, right.indexedDB) &&
    left.debounceMs === right.debounceMs &&
    left.maxAssetBytes === right.maxAssetBytes &&
    sameImageTypes(left.allowedImageTypes, right.allowedImageTypes);

const toInputs = (options: BrowserRaurusBindingOptions, pageId: string) =>
    ({
        pageId,
        store: options.store,
        databaseName: options.databaseName,
        indexedDB: options.indexedDB,
        debounceMs: options.debounceMs,
        maxAssetBytes: options.maxAssetBytes,
        allowedImageTypes: options.allowedImageTypes,
    }) satisfies ControllerInputs;

const buildControllerOptions = (
    options: BrowserRaurusBindingOptions,
    pageId: string,
    callbacks: {
        onError: (error: Error) => void;
        onPlaceholdersChange: (placeholders: Map<string, Data>) => void;
        onStateChange: (state: BrowserRaurusState) => void;
    }
) => {
    const result: BrowserRaurusControllerOptions = {
        pageId,
        ...callbacks,
    };

    if (options.debounceMs !== undefined) {
        result.debounceMs = options.debounceMs;
    }

    if (options.store !== undefined) {
        result.store = options.store;
    }

    if (options.databaseName !== undefined) {
        result.databaseName = options.databaseName;
    }

    if (options.indexedDB !== undefined) {
        result.indexedDB = options.indexedDB;
    }

    if (options.maxAssetBytes !== undefined) {
        result.maxAssetBytes = options.maxAssetBytes;
    }

    if (options.allowedImageTypes !== undefined) {
        result.allowedImageTypes = options.allowedImageTypes;
    }

    return result;
};

export const createBrowserRaurusBinding = (
    initialOptions: BrowserRaurusBindingOptions = {}
) => {
    let options = initialOptions;
    let generation = 0;
    let currentRun: ControllerRun | null = null;
    let controllerInputs: ControllerInputs | null = null;

    let state: BindingState = {
        loading: true,
        placeholders: null,
        pageId: resolveBrowserPageId(
            initialOptions,
            typeof window === "undefined" ? "/" : window.location.pathname
        ),
        saveStatus: SAVE_STATUS_ENUM.IDLE,
        hasUnpublishedDraft: false,
        publishable: false,
    };

    const listeners = new Set<() => void>();

    const reportError = (error: Error) => {
        const handler = options.onError;

        if (handler === undefined) {
            console.error("[raurus/browser]", error);

            return;
        }

        try {
            handler(error);
        } catch (handlerError: unknown) {
            console.error(
                "[raurus/browser] The onError handler failed.",
                handlerError
            );
        }
    };

    const handleEditModeChange = (editMode: boolean) => {
        currentRun?.controller.handleEditModeChange(editMode);
    };

    const handlePlaceholderChange: NonNullable<
        RaurusOptions["onPlaceholderChange"]
    > = (data, details) => {
        currentRun?.controller.handlePlaceholderChange(data, details.reason);
    };

    const handleSave: SaveHandler = async () => {
        await currentRun?.controller.flush();
    };

    const handlePublish: PublishHandler = async () =>
        await (currentRun?.controller.publish() ?? Promise.resolve(false));

    const resolveImage: ImageResolver = async (file) => {
        const run = currentRun;

        if (run === null) {
            throw new Error("Browser editing is not ready.");
        }

        return await run.controller.resolveImage(file);
    };

    const buildSnapshot = () =>
        ({
            ready: !state.loading && state.placeholders !== null,
            placeholders: state.placeholders,
            providerProps: {
                initialPlaceholders: state.placeholders ?? EMPTY_PLACEHOLDERS,
                canEdit: options.canEdit ?? true,
                hasAdminSurface: options.hasAdminSurface ?? false,
                drawerHint: options.drawerHint ?? DEFAULT_BROWSER_DRAWER_HINT,
                saveStatus: state.saveStatus,
                publishable: state.publishable,
                hasUnpublishedDraft: state.hasUnpublishedDraft,
                onEditModeChange: handleEditModeChange,
                onPlaceholderChange: handlePlaceholderChange,
                onSave: handleSave,
                onPublish: handlePublish,
                resolveImage,
            },
            providerKey: `${state.pageId}:${generation}`,
            saveStatus: state.saveStatus,
            hasUnpublishedDraft: state.hasUnpublishedDraft,
            publishable: state.publishable,
        }) satisfies BrowserRaurusBindingSnapshot;

    let snapshot = buildSnapshot();

    const refreshSnapshot = () => {
        snapshot = buildSnapshot();

        for (const listener of listeners) {
            listener();
        }
    };

    const updatePlaceholders = (placeholders: Map<string, Data>) => {
        state = { ...state, loading: false, placeholders };
        refreshSnapshot();
    };

    const updateState = (nextState: BrowserRaurusState) => {
        if (
            state.saveStatus === nextState.saveStatus &&
            state.hasUnpublishedDraft === nextState.hasUnpublishedDraft &&
            state.publishable === nextState.publishable
        ) {
            return;
        }

        state = {
            ...state,
            saveStatus: nextState.saveStatus,
            hasUnpublishedDraft: nextState.hasUnpublishedDraft,
            publishable: nextState.publishable,
        };
        refreshSnapshot();
    };

    const disposeRun = async (run: ControllerRun) => {
        run.gate.active = false;

        if (run.disposeTask !== null) {
            await run.disposeTask;

            return;
        }

        const cleanup = async () => {
            await run.initTask.catch(() => false);
            await run.controller.dispose().catch(() => false);
        };

        run.disposeTask = cleanup();

        await run.disposeTask;
    };

    const startController = (
        pageId: string,
        nextOptions: BrowserRaurusBindingOptions
    ) => {
        const gate = { active: true };

        const controller = createBrowserRaurusController(
            buildControllerOptions(nextOptions, pageId, {
                onError: (error) => {
                    if (!gate.active) {
                        return;
                    }

                    reportError(error);
                },
                onPlaceholdersChange: (placeholders) => {
                    if (!gate.active) {
                        return;
                    }

                    updatePlaceholders(placeholders);
                },
                onStateChange: (nextState) => {
                    if (!gate.active) {
                        return;
                    }

                    updateState(nextState);
                },
            })
        );

        const run: ControllerRun = {
            controller,
            gate,
            disposeTask: null,
            initTask: Promise.resolve(),
        };

        currentRun = run;

        run.initTask = (async () => {
            try {
                await controller.initialize();
            } catch (error: unknown) {
                if (!gate.active) {
                    return;
                }

                const normalized =
                    error instanceof Error && error.message.length > 0
                        ? error
                        : new Error("Could not load browser content.");

                reportError(normalized);

                if (!gate.active) {
                    return;
                }

                state = {
                    ...state,
                    loading: false,
                    placeholders: new Map<string, Data>(),
                };
                refreshSnapshot();
            }
        })();

        return run;
    };

    const sync = (
        pathname: string,
        nextOptions: BrowserRaurusBindingOptions
    ) => {
        options = nextOptions;

        const pageId = resolveBrowserPageId(options, pathname);
        const nextInputs = toInputs(options, pageId);

        const needsController =
            currentRun === null ||
            controllerInputs === null ||
            !sameInputs(controllerInputs, nextInputs);

        if (needsController) {
            const previous = currentRun;

            currentRun = null;

            if (previous !== null) {
                void disposeRun(previous);
            }

            controllerInputs = nextInputs;
            state = {
                loading: true,
                placeholders: null,
                pageId,
                saveStatus: SAVE_STATUS_ENUM.IDLE,
                hasUnpublishedDraft: false,
                publishable: false,
            };
            startController(pageId, options);
            refreshSnapshot();

            return;
        }

        const canEdit = options.canEdit ?? true;
        const hasAdminSurface = options.hasAdminSurface ?? false;
        const drawerHint = options.drawerHint ?? DEFAULT_BROWSER_DRAWER_HINT;

        if (
            snapshot.providerProps.canEdit !== canEdit ||
            snapshot.providerProps.hasAdminSurface !== hasAdminSurface ||
            snapshot.providerProps.drawerHint !== drawerHint
        ) {
            refreshSnapshot();
        }
    };

    const flush = async () => {
        await currentRun?.controller.flush();
    };

    const clear = async () => {
        const run = currentRun;

        if (run === null) {
            throw new Error("Browser editing is not ready.");
        }

        await run.controller.clear();

        if (currentRun === run) {
            generation += 1;
            refreshSnapshot();
        }
    };

    const dispose = async () => {
        const run = currentRun;

        currentRun = null;
        controllerInputs = null;

        if (run !== null) {
            await disposeRun(run);
        }
    };

    const binding: BrowserRaurusBinding = {
        getSnapshot: () => snapshot,
        subscribe: (listener) => {
            listeners.add(listener);

            return () => {
                listeners.delete(listener);
            };
        },
        sync,
        dispose,
        flush,
        clear,
    };

    return binding;
};
