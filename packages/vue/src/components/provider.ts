import { raurus } from "@raurus/core";
import type { RaurusOptions } from "@raurus/core";
import { usePart, usePrimitive } from "@ui-sdk/vue/primitive";
import { defineComponent, h, inject, isVNode, provide, watch } from "vue";
import type { Component, VNodeChild } from "vue";

import {
    createRaurusContext,
    RaurusContextKey,
    RaurusPlaceholderRegistryKey,
} from "../context";
import type { RaurusPlaceholderRegistry } from "../context";
import { isDev } from "../dev";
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

const buildOptions = (props: RaurusProviderProps) => {
    const options: RaurusOptions = {};

    if (props.enableEdit !== undefined) {
        options.enableEdit = props.enableEdit;
    }

    if (props.canEdit !== undefined) {
        options.canEdit = props.canEdit;
    }

    if (props.dashboardUrl !== undefined) {
        options.dashboardUrl = props.dashboardUrl;
    }

    if (props.hasAdminSurface !== undefined) {
        options.hasAdminSurface = props.hasAdminSurface;
    }

    if (props.drawerHint !== undefined) {
        options.drawerHint = props.drawerHint;
    }

    if (props.saveStatus !== undefined) {
        options.saveStatus = props.saveStatus;
    }

    if (props.publishable !== undefined) {
        options.publishable = props.publishable;
    }

    if (props.hasUnpublishedDraft !== undefined) {
        options.hasUnpublishedDraft = props.hasUnpublishedDraft;
    }

    if (props.onSave !== undefined) {
        options.onSave = props.onSave;
    }

    if (props.onPublish !== undefined) {
        options.onPublish = props.onPublish;
    }

    if (props.initialPlaceholders !== undefined) {
        options.initialPlaceholders = props.initialPlaceholders;
    }

    if (props.onEditModeChange !== undefined) {
        options.onEditModeChange = props.onEditModeChange;
    }

    if (props.onSelectedChange !== undefined) {
        options.onSelectedChange = props.onSelectedChange;
    }

    if (props.onEditingChange !== undefined) {
        options.onEditingChange = props.onEditingChange;
    }

    if (props.onPlaceholderChange !== undefined) {
        options.onPlaceholderChange = props.onPlaceholderChange;
    }

    if (props.resolveImage !== undefined) {
        options.resolveImage = props.resolveImage;
    }

    return options;
};

const isNodeOfType = (value: VNodeChild, component: Component) =>
    isVNode(value) && value.type === component;

export const RaurusProvider = defineComponent<RaurusProviderProps>(
    (props, { attrs, slots }) => {
        const handle = usePrimitive(raurus, () => buildOptions(props));
        const placeholderCounts = new Map<string, number>();

        const registerPlaceholderId = (id: string) => {
            const count = (placeholderCounts.get(id) ?? 0) + 1;
            placeholderCounts.set(id, count);

            if (count === 2 && isDev()) {
                console.warn(
                    `[Raurus] Duplicate placeholder id "${id}". Each placeholder on a Page needs a unique id; stored content is shared for duplicate ids.`
                );
            }

            return () => {
                const current = placeholderCounts.get(id) ?? 0;

                if (current <= 1) {
                    placeholderCounts.delete(id);
                } else {
                    placeholderCounts.set(id, current - 1);
                }
            };
        };

        const placeholderRegistry: RaurusPlaceholderRegistry = {
            register: registerPlaceholderId,
        };

        provide(RaurusPlaceholderRegistryKey, placeholderRegistry);

        const context = createRaurusContext(handle.api, () => handle.state);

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
