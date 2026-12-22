"use client";

import { raurus } from "@raurus/core-ui";
import type {
    Data,
    RaurusApi,
    RaurusOptions,
    RaurusState,
} from "@raurus/core-ui";
import { usePart, usePrimitive } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import {
    createContext,
    isValidElement,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useSyncExternalStore,
} from "react";
import type { CSSProperties, ReactNode } from "react";

import { flattenChildren } from "./children";
import { RaurusDrawer } from "./drawer";
import { RaurusIdTooltip } from "./id-tooltip";
import { RaurusLauncher } from "./launcher";

export interface RaurusProviderProps
    extends
        RaurusOptions,
        Omit<PartProps<"div">, "children" | "className" | "style"> {
    children?: ReactNode;
    className?: string;
    style?: CSSProperties;
}

export interface RaurusContextValue extends RaurusApi {
    state: RaurusState;
    editMode: boolean;
    selectedId: string | null;
    editingId: string | null;
}

const RaurusContext = createContext<RaurusContextValue | null>(null);

/** Reads the provider's initial placeholder map without requiring the context value. */
export const RaurusInitialContext = createContext<ReadonlyMap<
    string,
    Data
> | null>(null);

export const RaurusProvider = ({
    children,
    className,
    enableEdit,
    canEdit,
    dashboardUrl,
    saveStatus,
    onSave,
    onPublish,
    initialPlaceholders,
    onEditModeChange,
    onEditingChange,
    onPlaceholderChange,
    onSelectedChange,
    resolveImage,
    style,
    ...props
}: RaurusProviderProps) => {
    const options: RaurusOptions = {};

    if (enableEdit !== undefined) {
        options.enableEdit = enableEdit;
    }
    if (canEdit !== undefined) {
        options.canEdit = canEdit;
    }
    if (dashboardUrl !== undefined) {
        options.dashboardUrl = dashboardUrl;
    }
    if (saveStatus !== undefined) {
        options.saveStatus = saveStatus;
    }
    if (onSave !== undefined) {
        options.onSave = onSave;
    }
    if (onPublish !== undefined) {
        options.onPublish = onPublish;
    }
    if (initialPlaceholders !== undefined) {
        options.initialPlaceholders = initialPlaceholders;
    }
    if (onEditModeChange !== undefined) {
        options.onEditModeChange = onEditModeChange;
    }
    if (onSelectedChange !== undefined) {
        options.onSelectedChange = onSelectedChange;
    }
    if (onEditingChange !== undefined) {
        options.onEditingChange = onEditingChange;
    }
    if (onPlaceholderChange !== undefined) {
        options.onPlaceholderChange = onPlaceholderChange;
    }
    if (resolveImage !== undefined) {
        options.resolveImage = resolveImage;
    }

    const handle = usePrimitive(raurus, options);
    const { instance } = handle;
    const latestPlaceholders = useRef(initialPlaceholders);

    useEffect(() => {
        if (initialPlaceholders === latestPlaceholders.current) {
            return;
        }
        latestPlaceholders.current = initialPlaceholders;
        handle.api.replacePlaceholders(
            initialPlaceholders === undefined
                ? new Map<string, Data>()
                : new Map(initialPlaceholders)
        );
    }, [handle.api, initialPlaceholders]);

    const subscribe = useCallback(
        (onStoreChange: () => void) => instance.subscribe(onStoreChange),
        [instance]
    );
    const getSnapshot = useCallback(() => instance.get(), [instance]);
    const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

    const contextValue = useMemo<RaurusContextValue>(
        () => ({
            ...handle.api,
            state,
            editMode: state.editMode,
            selectedId: state.selected[0] ?? null,
            editingId: state.editing,
        }),
        [handle.api, state]
    );

    const items = flattenChildren(children);
    const hasTooltip = items.some(
        (child) => isValidElement(child) && child.type === RaurusIdTooltip
    );
    const hasDrawer = items.some(
        (child) => isValidElement(child) && child.type === RaurusDrawer
    );
    const hasLauncher = items.some(
        (child) => isValidElement(child) && child.type === RaurusLauncher
    );

    return usePart(
        handle,
        "root",
        {},
        {
            ...props,
            ...(className === undefined ? {} : { className }),
            style: { display: "contents", ...style },
            children: (
                <RaurusInitialContext.Provider
                    value={initialPlaceholders ?? null}
                >
                    <RaurusContext.Provider value={contextValue}>
                        {children}
                        {hasTooltip ? null : <RaurusIdTooltip />}
                        {hasLauncher ? null : <RaurusLauncher />}
                        {hasDrawer ? null : <RaurusDrawer />}
                    </RaurusContext.Provider>
                </RaurusInitialContext.Provider>
            ),
        },
        "div"
    );
};

export const useRaurus = (): RaurusContextValue => {
    const context = useContext(RaurusContext);

    if (!context) {
        throw new Error("useRaurus must be used within RaurusProvider");
    }

    return context;
};
