"use client";

import { raurus } from "@raurus/core-ui";
import type { Data } from "@raurus/core-ui";
import type { PartProps } from "@ui-sdk/react/primitive";
import { usePart } from "@ui-sdk/react/primitive";
import { Fragment, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import { isString } from "../type-guards";
import { flattenChildren } from "./children";
import { useRaurusEditable, withEditableProps } from "./editable-shared";
import type { EditablePropsMap, IntrinsicTag } from "./editable-shared";

type NativeElement = ReactElement<EditablePropsMap, IntrinsicTag>;

const isNativeElement = (value: unknown): value is NativeElement =>
    isValidElement(value) && typeof value.type === "string";

const composeProps = (
    tag: IntrinsicTag,
    props: EditablePropsMap,
    targetProps: EditablePropsMap | undefined,
    elementId: string,
    children: ReactNode,
    initialData: Data | undefined
) => {
    const base: EditablePropsMap =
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

    const targetId = isString(targetProps?.["id"])
        ? targetProps["id"]
        : undefined;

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
