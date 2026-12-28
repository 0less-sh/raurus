"use client";

import { resolvePlaceholderRender } from "@raurus/core-ui";
import type { Data, EditableProps, PlaceholderRender } from "@raurus/core-ui";
import { mergeProps } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import { useContext, useEffect, useId, useState } from "react";
import type { CSSProperties, JSX, ReactNode } from "react";

import { isDev } from "../dev";
import { RaurusPlaceholderRegistryContext, useRaurus } from "./provider";

export type IntrinsicTag = keyof JSX.IntrinsicElements;

export type EditablePropValue =
    | ReactNode
    | symbol
    | CSSProperties
    | { readonly __html: string | TrustedHTML }
    | { readonly current: Element | null }
    | ((...args: never[]) => void);

export type EditablePropsMap = Record<string, EditablePropValue>;

export type EditableSlotProps = EditableProps & { id?: string };

export interface UseEditableBindingOptions {
    id?: string | undefined;
    placeholderId?: string | undefined;
    targetId?: string | undefined;
    plainText?: boolean | undefined;
    displayName: string;
}

export interface EditableBinding {
    elementId: string;
    placeholderKey: string;
    initialData: Data | undefined;
    slotProps: EditableSlotProps;
}

const normalizeId = (value: string | undefined) =>
    value !== undefined && value.length > 0 ? value : undefined;

export const useRaurusEditable = ({
    id,
    placeholderId,
    targetId,
    plainText,
    displayName,
}: UseEditableBindingOptions) => {
    const generatedId = useId();

    const explicitId =
        normalizeId(placeholderId) ?? normalizeId(id) ?? normalizeId(targetId);

    const elementId = explicitId ?? generatedId;
    const { getInitialPlaceholder } = useRaurus();
    const registry = useContext(RaurusPlaceholderRegistryContext);
    const placeholderKey = explicitId ?? generatedId;

    const [initialState, setInitialState] = useState<{
        key: string;
        data: Data | undefined;
    }>(() => ({
        key: placeholderKey,
        data: getInitialPlaceholder(placeholderKey),
    }));

    let initialData = initialState.data;

    if (initialState.key !== placeholderKey) {
        initialData = getInitialPlaceholder(placeholderKey);
        setInitialState({ key: placeholderKey, data: initialData });
    }

    useEffect(() => {
        if (explicitId === undefined && isDev()) {
            console.warn(
                `[Raurus] <${displayName}> is missing a stable id. Pass id or placeholderId so saved content stays attached to the same Placeholder; the generated id fallback only lasts for this mount.`
            );
        }
    }, [explicitId, displayName]);

    useEffect(() => {
        const unregister =
            registry !== null && explicitId !== undefined
                ? registry.register(placeholderKey)
                : undefined;

        return () => {
            unregister?.();
        };
    }, [explicitId, placeholderKey, registry]);

    const slotProps: EditableSlotProps = {
        id: elementId,
    };

    if (explicitId !== undefined) {
        slotProps.placeholderId = explicitId;
    }

    if (plainText !== undefined) {
        slotProps.plainText = plainText;
    }

    return { elementId, placeholderKey, initialData, slotProps };
};

export const applyInitialData = (
    tag: IntrinsicTag,
    base: EditablePropsMap,
    data: Data
) => {
    const rendered: PlaceholderRender = resolvePlaceholderRender(data, tag);
    const attributes = rendered.attributes ?? {};
    const next: EditablePropsMap = {};

    for (const [key, value] of Object.entries(base)) {
        if (key === "children" && rendered.html !== undefined) {
            continue;
        }

        if (attributes[key] !== null) {
            next[key] = value;
        }
    }

    if (rendered.html !== undefined) {
        next["dangerouslySetInnerHTML"] = { __html: rendered.html };
    }

    if (rendered.text !== undefined) {
        next["children"] = rendered.text;
    }

    for (const [name, value] of Object.entries(attributes)) {
        if (value !== null) {
            next[name] = value;
        }
    }

    return next;
};

export const withEditableProps = (
    tag: IntrinsicTag,
    base: EditablePropsMap,
    initialData: Data | undefined
) => {
    const resolved =
        initialData === undefined
            ? base
            : applyInitialData(tag, base, initialData);

    // SAFETY: base only carries React element props for an intrinsic tag.
    return mergeProps(resolved as Partial<PartProps<IntrinsicTag>>, {
        suppressContentEditableWarning: true,
    });
};
