"use client";

import { raurus } from "@raurus/core-ui";
import type { Data, EditableProps } from "@raurus/core-ui";
import { mergeProps, usePart } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import { isValidElement, useContext, useId, useState } from "react";
import type { JSX, ReactElement, ReactNode } from "react";

import { flattenChildren } from "./children";
import { RaurusInitialContext } from "./provider";

type IntrinsicTag = keyof JSX.IntrinsicElements;

type EditableSlotProps = EditableProps & { id?: string };

type NativeElement = ReactElement<Record<string, unknown>, IntrinsicTag>;

const isNativeElement = (value: unknown): value is NativeElement =>
    isValidElement(value) && typeof value.type === "string";

const applyInitialData = (
    tag: IntrinsicTag,
    base: Record<string, unknown>,
    data: Data
): void => {
    if (data.type === "text") {
        if (tag !== "img") {
            delete base["children"];
            base["dangerouslySetInnerHTML"] = { __html: data.content };
        }
        return;
    }

    if (data.type === "image") {
        if (tag === "img") {
            if (data.url.length === 0) {
                delete base["src"];
            } else {
                base["src"] = data.url;
            }
        }
        return;
    }

    if (tag === "a") {
        base["href"] = data.link;
    }
    if (tag !== "img") {
        base["children"] = data.text;
    }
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
    if (initialData !== undefined) {
        applyInitialData(tag, base, initialData);
    }
    return mergeProps(base as Partial<PartProps<IntrinsicTag>>, {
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
    const elementId = id ?? placeholderId ?? targetId;
    const initialPlaceholders = useContext(RaurusInitialContext);
    const placeholderKey = placeholderId ?? elementId ?? generatedId;
    // Capture the first server/client snapshot once per mount so later draft
    // replacements applied through DOM binding are not overwritten by React.
    // oxlint-disable-next-line react/hook-use-state -- one-time capture, no setter
    const [initialData] = useState<Data | undefined>(() =>
        initialPlaceholders?.get(placeholderKey)
    );

    const slotProps: EditableSlotProps = {
        id: elementId ?? generatedId,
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
