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
    useLayoutEffect,
    useMemo,
    useRef,
    useSyncExternalStore,
} from "react";
import type { CSSProperties, ReactNode } from "react";

import { isDev } from "../dev";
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

export interface RaurusContextValue extends RaurusApi {
    state: RaurusState;
    editMode: boolean;
    selectedId: string | null;
    editingId: string | null;
}

const RaurusContext = createContext<RaurusContextValue | null>(null);

const useIsomorphicLayoutEffect =
    typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface RaurusPlaceholderRegistry {
    register: (id: string) => () => void;
}

export const RaurusPlaceholderRegistryContext =
    createContext<RaurusPlaceholderRegistry | null>(null);

// oxlint-disable-next-line eslint/complexity -- forwards the full Provider option surface to the core-ui primitive.
export const RaurusProvider = ({
    children,
    className,
    enableEdit,
    canEdit,
    dashboardUrl,
    hasAdminSurface,
    drawerHint,
    locale,
    translator,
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

    if (hasAdminSurface !== undefined) {
        options.hasAdminSurface = hasAdminSurface;
    }

    if (drawerHint !== undefined) {
        options.drawerHint = drawerHint;
    }

    if (locale !== undefined) {
        options.locale = locale;
    }

    if (translator !== undefined) {
        options.translator = translator;
    }

    if (saveStatus !== undefined) {
        options.saveStatus = saveStatus;
    }

    if (publishable !== undefined) {
        options.publishable = publishable;
    }

    if (hasUnpublishedDraft !== undefined) {
        options.hasUnpublishedDraft = hasUnpublishedDraft;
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
    const placeholderIdsRef = useRef<Map<string, number>>(new Map());

    const registerPlaceholderId = useCallback((id: string) => {
        const counts = placeholderIdsRef.current;
        const count = (counts.get(id) ?? 0) + 1;
        counts.set(id, count);

        if (count === 2 && isDev()) {
            console.warn(
                `[Raurus] Duplicate placeholder id "${id}". Each placeholder on a Page needs a unique id; stored content is shared for duplicate ids.`
            );
        }

        return () => {
            const current = counts.get(id) ?? 0;

            if (current <= 1) {
                counts.delete(id);
            } else {
                counts.set(id, current - 1);
            }
        };
    }, []);

    const placeholderRegistry = useMemo<RaurusPlaceholderRegistry>(
        () => ({ register: registerPlaceholderId }),
        [registerPlaceholderId]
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
