import {
    createRaurusContextValue,
    createRaurusPlaceholderRegistry,
    raurus,
    toRaurusOptions,
} from "@raurus/core";
import type { RaurusOptions } from "@raurus/core";
import { usePart, usePrimitive } from "@ui-sdk/vue/primitive";
import { defineComponent, h, inject, isVNode, provide, watch } from "vue";
import type { Component, VNodeChild } from "vue";

import { RaurusContextKey, RaurusPlaceholderRegistryKey } from "../context";
import { RaurusDrawer } from "./overlays/drawer";
import { RaurusIdTooltip } from "./overlays/id-tooltip";
import { RaurusLauncher } from "./overlays/launcher";

export type { RaurusContextValue, RaurusPlaceholderRegistry } from "../context";

export type RaurusStyle = string | Record<string, string | number>;

export interface RaurusProviderProps extends RaurusOptions {
    className?: string;
    style?: RaurusStyle;
}

const runtimeProps = {
    enableEdit: { type: Boolean, default: undefined },
    canEdit: { type: Boolean, default: undefined },
    dashboardUrl: { type: String, default: undefined },
    hasAdminSurface: { type: Boolean, default: undefined },
    drawerHint: { type: String, default: undefined },
    saveStatus: { type: null, default: undefined },
    publishable: { type: Boolean, default: undefined },
    hasUnpublishedDraft: { type: Boolean, default: undefined },
    onSave: { type: null, default: undefined },
    onPublish: { type: null, default: undefined },
    initialPlaceholders: { type: null, default: undefined },
    onEditModeChange: { type: null, default: undefined },
    onSelectedChange: { type: null, default: undefined },
    onEditingChange: { type: null, default: undefined },
    onPlaceholderChange: { type: null, default: undefined },
    resolveImage: { type: null, default: undefined },
    className: { type: String, default: undefined },
    style: { type: null, default: undefined },
} as const;

const buildOptions = (props: RaurusProviderProps) =>
    toRaurusOptions({
        enableEdit: props.enableEdit,
        canEdit: props.canEdit,
        dashboardUrl: props.dashboardUrl,
        hasAdminSurface: props.hasAdminSurface,
        drawerHint: props.drawerHint,
        saveStatus: props.saveStatus,
        publishable: props.publishable,
        hasUnpublishedDraft: props.hasUnpublishedDraft,
        onSave: props.onSave,
        onPublish: props.onPublish,
        initialPlaceholders: props.initialPlaceholders,
        onEditModeChange: props.onEditModeChange,
        onSelectedChange: props.onSelectedChange,
        onEditingChange: props.onEditingChange,
        onPlaceholderChange: props.onPlaceholderChange,
        resolveImage: props.resolveImage,
    });

const isNodeOfType = (value: VNodeChild, component: Component) =>
    isVNode(value) && value.type === component;

export const RaurusProvider = defineComponent<RaurusProviderProps>(
    (props, { attrs, slots }) => {
        const handle = usePrimitive(raurus, () => buildOptions(props));
        const placeholderRegistry = createRaurusPlaceholderRegistry();

        provide(RaurusPlaceholderRegistryKey, placeholderRegistry);

        const context = createRaurusContextValue(
            handle.api,
            () => handle.state
        );

        provide(RaurusContextKey, context);

        watch(
            () => props.initialPlaceholders,
            (next, previous) => {
                if (next === previous) {
                    return;
                }

                handle.api.replacePlaceholders(
                    next === undefined
                        ? new Map<string, never>()
                        : new Map(next)
                );
            }
        );

        const rootProps = () => {
            const style = [attrs.style, { display: "contents" }, props.style];
            const result = { ...attrs, style };

            if (props.className === undefined) {
                return result;
            }

            return { ...result, class: [attrs.class, props.className] };
        };

        return usePart(handle, "root", () => ({}), rootProps, {
            tag: "div",
            children: () => {
                const current = slots["default"]?.() ?? [];
                const items = Array.isArray(current) ? current : [current];
                const overlays: VNodeChild[] = [];

                if (
                    !items.some((item) => isNodeOfType(item, RaurusIdTooltip))
                ) {
                    overlays.push(h(RaurusIdTooltip));
                }

                if (!items.some((item) => isNodeOfType(item, RaurusLauncher))) {
                    overlays.push(h(RaurusLauncher));
                }

                if (!items.some((item) => isNodeOfType(item, RaurusDrawer))) {
                    overlays.push(h(RaurusDrawer));
                }

                return [...items, ...overlays];
            },
        });
    },
    {
        name: "RaurusProvider",
        inheritAttrs: false,
        props: runtimeProps,
    }
);

export const useRaurus = () => {
    const context = inject(RaurusContextKey, null);

    if (context === null) {
        throw new Error("useRaurus must be used within RaurusProvider");
    }

    return context;
};
