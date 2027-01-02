"use client";

import {
    raurus,
    createRaurusContextValue,
    createRaurusPlaceholderRegistry,
    toRaurusOptions,
} from "@raurus/core";
import type {
    Data,
    RaurusContextValue,
    RaurusOptions,
    RaurusPlaceholderRegistry,
} from "@raurus/core";
import { usePart, usePrimitive } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import {
    createContext,
    isValidElement,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useSyncExternalStore,
} from "react";
import type { CSSProperties, ReactNode } from "react";

import { flattenChildren } from "./children";
import { RaurusDrawer } from "./drawer";
import type { EditablePropsMap } from "./editable-shared";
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

export type {
    RaurusContextValue,
    RaurusPlaceholderRegistry,
} from "@raurus/core";

const RaurusContext = createContext<RaurusContextValue | null>(null);

const useIsomorphicLayoutEffect =
    typeof window === "undefined" ? useEffect : useLayoutEffect;

export const RaurusPlaceholderRegistryContext =
    createContext<RaurusPlaceholderRegistry | null>(null);

// oxlint-disable-next-line eslint/complexity -- forwards the full Provider option surface to the core primitive.
export const RaurusProvider = ({
    children,
    className,
    enableEdit,
    canEdit,
    dashboardUrl,
    hasAdminSurface,
    drawerHint,
    saveStatus,
    publishable,
    hasUnpublishedDraft,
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
    const options = toRaurusOptions({
        enableEdit,
        canEdit,
        dashboardUrl,
        hasAdminSurface,
        drawerHint,
        saveStatus,
        onSave,
        onPublish,
        publishable,
        hasUnpublishedDraft,
        initialPlaceholders,
        onEditModeChange,
        onSelectedChange,
        onEditingChange,
        onPlaceholderChange,
        resolveImage,
    });

    const handle = usePrimitive(raurus, options);
    const { instance } = handle;
    const latestPlaceholders = useRef(initialPlaceholders);

    const placeholderRegistry = useMemo<RaurusPlaceholderRegistry>(
        () => createRaurusPlaceholderRegistry(),
        []
    );

    useIsomorphicLayoutEffect(() => {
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
        () => createRaurusContextValue(handle.api, () => state),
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

    const rootProps: EditablePropsMap = {
        ...props,
        style: { display: "contents", ...style },
        children: (
            <RaurusPlaceholderRegistryContext.Provider
                value={placeholderRegistry}
            >
                <RaurusContext.Provider value={contextValue}>
                    {children}
                    {hasTooltip ? null : <RaurusIdTooltip />}
                    {hasLauncher ? null : <RaurusLauncher />}
                    {hasDrawer ? null : <RaurusDrawer />}
                </RaurusContext.Provider>
            </RaurusPlaceholderRegistryContext.Provider>
        ),
    };

    if (className !== undefined) {
        rootProps["className"] = className;
    }

    return usePart(handle, "root", {}, rootProps, "div");
};

export const useRaurus = () => {
    const context = useContext(RaurusContext);

    if (!context) {
        throw new Error("useRaurus must be used within RaurusProvider");
    }

    return context;
};
