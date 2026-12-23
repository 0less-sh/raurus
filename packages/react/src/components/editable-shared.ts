"use client";

import { resolvePlaceholderRender } from "@raurus/core-ui";
import type { Data, EditableProps } from "@raurus/core-ui";
import { mergeProps } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import { useContext, useEffect, useId, useState } from "react";
import type { JSX } from "react";

import { isDev } from "../dev";
import { RaurusPlaceholderRegistryContext, useRaurus } from "./provider";

export type IntrinsicTag = keyof JSX.IntrinsicElements;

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

export const useRaurusEditable = ({
    id,
    placeholderId,
    targetId,
    plainText,
    displayName,
}: UseEditableBindingOptions): EditableBinding => {
    const generatedId = useId();
    const providedId = placeholderId ?? id ?? targetId;
    const explicitId =
        providedId !== undefined && providedId.length > 0
            ? providedId
            : undefined;
    const elementId = explicitId ?? generatedId;
    const { getInitialPlaceholder } = useRaurus();
    const registry = useContext(RaurusPlaceholderRegistryContext);
    const placeholderKey = explicitId ?? generatedId;
    // Capture the initial server/client snapshot once per mount so later draft
    // replacements applied through DOM binding are not overwritten by React.
    // oxlint-disable-next-line react/hook-use-state -- one-time capture, no setter
    const [initialData] = useState<Data | undefined>(() =>
        getInitialPlaceholder(placeholderKey)
    );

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
    if (placeholderId !== undefined) {
        slotProps.placeholderId = placeholderId;
    }
    if (plainText !== undefined) {
        slotProps.plainText = plainText;
    }

    return { elementId, placeholderKey, initialData, slotProps };
};

export const applyInitialData = (
    tag: IntrinsicTag,
    base: Record<string, unknown>,
    data: Data
): Record<string, unknown> => {
    const rendered = resolvePlaceholderRender(data, tag);
    const attributes = rendered.attributes ?? {};
    const next: Record<string, unknown> = {};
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
    base: Record<string, unknown>,
    initialData: Data | undefined
): PartProps<IntrinsicTag> => {
    const resolved =
        initialData === undefined
            ? base
            : applyInitialData(tag, base, initialData);
    return mergeProps(resolved as Partial<PartProps<IntrinsicTag>>, {
        suppressContentEditableWarning: true,
    });
};
