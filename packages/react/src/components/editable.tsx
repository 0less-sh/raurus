"use client";

import { raurus } from "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";
import type { PartProps } from "@ui-sdk/react/primitive";
import { usePart } from "@ui-sdk/react/primitive";
import { Fragment, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import { flattenChildren } from "./children";
import { useRaurusEditable, withEditableProps } from "./editable-shared";
import type { IntrinsicTag } from "./editable-shared";

type NativeElement = ReactElement<Record<string, unknown>, IntrinsicTag>;

const isNativeElement = (value: unknown): value is NativeElement =>
    isValidElement(value) && typeof value.type === "string";

const composeProps = (
    tag: IntrinsicTag,
    props: Record<string, unknown>,
    targetProps: Record<string, unknown> | undefined,
    elementId: string,
    children: ReactNode,
    initialData: Data | undefined
): PartProps<IntrinsicTag> => {
    const base: Record<string, unknown> =
        targetProps === undefined
            ? {
                  ...props,
                  id: elementId,
                  children,
              }
            : {
                  ...props,
                  ...targetProps,
                  id: elementId,
                  children: targetProps["children"],
              };

    return withEditableProps(tag, base, initialData);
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

    const targetProps = target?.props;

    const targetId =
        typeof targetProps?.["id"] === "string" ? targetProps["id"] : undefined;

    const { elementId, initialData, placeholderKey, slotProps } =
        useRaurusEditable({
            id,
            placeholderId,
            targetId,
            plainText,
            displayName: "RaurusEditable",
        });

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
    const keyedEditable = <Fragment key={placeholderKey}>{editable}</Fragment>;

    if (others.length === 0) {
        return keyedEditable;
    }

    return (
        <>
            {keyedEditable}
            {others}
        </>
    );
};
