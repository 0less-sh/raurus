"use client";

import { raurus, resolvePlaceholderRender } from "@raurus/core-ui";
import type { Data, EditableProps } from "@raurus/core-ui";
import { mergeProps, usePart } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import { isValidElement, useContext, useEffect, useId, useState } from "react";
import type { JSX, ReactElement, ReactNode } from "react";

import { isDev } from "../dev";
import { flattenChildren } from "./children";
import { RaurusPlaceholderRegistryContext, useRaurus } from "./provider";

type IntrinsicTag = keyof JSX.IntrinsicElements;

type EditableSlotProps = EditableProps & { id?: string };

type NativeElement = ReactElement<Record<string, unknown>, IntrinsicTag>;

const isNativeElement = (value: unknown): value is NativeElement =>
    isValidElement(value) && typeof value.type === "string";

const applyInitialData = (
    tag: IntrinsicTag,
    base: Record<string, unknown>,
    data: Data
): Record<string, unknown> => {
    const rendered = resolvePlaceholderRender(data, tag);
    const attributes = rendered.attributes ?? {};
    const next: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(base)) {
        if (attributes[key] !== null && !("html" in rendered)) {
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

const composeProps = (
    tag: IntrinsicTag,
    props: Record<string, unknown>,
    targetProps: Record<string, unknown> | undefined,
    elementId: string | undefined,
    children: ReactNode,
    initialData: Data | undefined
): PartProps<IntrinsicTag> => {
    const base: Record<string, unknown> =
        targetProps === undefined
            ? {
                  ...props,
                  ...(elementId === undefined ? {} : { id: elementId }),
                  children,
              }
            : {
                  ...props,
                  ...targetProps,
                  ...(elementId === undefined ? {} : { id: elementId }),
                  children: targetProps["children"],
              };
    const resolved =
        initialData === undefined
            ? base
            : applyInitialData(tag, base, initialData);
    return mergeProps(resolved as Partial<PartProps<IntrinsicTag>>, {
        suppressContentEditableWarning: true,
    });
};

export type RaurusEditableProps = Omit<PartProps<"div">, "children" | "id"> & {
    id?: string;
    placeholderId?: string;
    plainText?: boolean;
    children?: ReactNode;
};

export const RaurusEditable = ({
    children,
    id,
    placeholderId,
    plainText,
    ...props
}: RaurusEditableProps) => {
    const items = flattenChildren(children);
    let target: NativeElement | undefined;
    for (const item of items) {
        if (isNativeElement(item)) {
            target = item;
            break;
        }
    }

    const generatedId = useId();
    const targetProps = target?.props;
    const targetId =
        typeof targetProps?.["id"] === "string" ? targetProps["id"] : undefined;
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
                "[Raurus] <RaurusEditable> is missing a stable id. Pass id or placeholderId (or id on its target child) so saved content stays attached to the same Placeholder; the generated id fallback only lasts for this mount."
            );
        }
    }, [explicitId]);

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

    const tag: IntrinsicTag = target && targetProps ? target.type : "div";
    const others =
        target === undefined ? [] : items.filter((item) => item !== target);
    const editableProps = composeProps(
        tag,
        props,
        target && targetProps ? targetProps : undefined,
        elementId,
        children,
        initialData
    );

    const editable = usePart(raurus, "editable", slotProps, editableProps, tag);

    if (others.length === 0) {
        return editable;
    }

    return (
        <>
            {editable}
            {others}
        </>
    );
};
