import { raurus, resolvePlaceholderRender } from "@raurus/core";
import type { Data, PlaceholderRender } from "@raurus/core";
import { usePart } from "@ui-sdk/vue/primitive";
import {
    computed,
    defineComponent,
    inject,
    onWatcherCleanup,
    shallowRef,
    toValue,
    useId,
    watch,
} from "vue";
import type { MaybeRefOrGetter, VNodeArrayChildren, VNodeChild } from "vue";

import { RaurusPlaceholderRegistryKey } from "../../context";
import { isDev } from "../../dev";
import { useRaurus } from "../provider";
import type { EditablePropsMap, EditableSlotProps } from "./types";

export const applyInitialAttributes = (
    base: EditablePropsMap,
    rendered: PlaceholderRender | undefined
) => {
    if (rendered?.attributes === undefined) {
        return { ...base };
    }

    const { attributes } = rendered;
    const next: EditablePropsMap = {};

    for (const [name, value] of Object.entries(base)) {
        if (attributes[name] !== null) {
            next[name] = value;
        }
    }

    for (const [name, value] of Object.entries(attributes)) {
        if (value !== null) {
            next[name] = value;
        }
    }

    return next;
};

const resolveInitialRender = (data: Data | undefined, tag: string) =>
    data === undefined ? undefined : resolvePlaceholderRender(data, tag);

interface EditableBindingOptions {
    readonly id: MaybeRefOrGetter<string | undefined>;
    readonly placeholderId: MaybeRefOrGetter<string | undefined>;
    readonly targetId: MaybeRefOrGetter<string | undefined>;
    readonly plainText: MaybeRefOrGetter<boolean | undefined>;
    readonly displayName: string;
}

const normalizeId = (value: string | undefined) =>
    value !== undefined && value.length > 0 ? value : undefined;

export const useRaurusEditable = (options: EditableBindingOptions) => {
    const generatedId = useId();
    const context = useRaurus();
    const registry = inject(RaurusPlaceholderRegistryKey, null);

    const explicitId = computed(
        () =>
            normalizeId(toValue(options.placeholderId)) ??
            normalizeId(toValue(options.id)) ??
            normalizeId(toValue(options.targetId))
    );

    const elementId = computed(() => explicitId.value ?? generatedId);
    const placeholderKey = computed(() => explicitId.value ?? generatedId);

    const initial = shallowRef<{ key: string; data: Data | undefined }>({
        key: placeholderKey.value,
        data: context.getInitialPlaceholder(placeholderKey.value),
    });

    const initialData = computed(() => {
        const key = placeholderKey.value;

        if (initial.value.key !== key) {
            const next = {
                key,
                data: context.getInitialPlaceholder(key),
            };

            initial.value = next;

            return next.data;
        }

        return initial.value.data;
    });

    watch(
        explicitId,
        (next) => {
            if (next === undefined && isDev()) {
                console.warn(
                    `[Raurus] <${options.displayName}> is missing a stable id. Pass id or placeholderId so saved content stays attached to the same Placeholder; the generated id fallback only lasts for this mount.`
                );
            }
        },
        { immediate: true }
    );

    watch(
        [explicitId, placeholderKey],
        ([explicit, key]) => {
            if (registry === null || explicit === undefined) {
                return;
            }

            onWatcherCleanup(registry.register(key));
        },
        { immediate: true }
    );

    const slotProps = computed<EditableSlotProps>(() => {
        const result: EditableSlotProps = { id: elementId.value };

        if (explicitId.value !== undefined) {
            result.placeholderId = explicitId.value;
        }

        const plainText = toValue(options.plainText);

        if (plainText !== undefined) {
            result.plainText = plainText;
        }

        return result;
    });

    return {
        elementId,
        placeholderKey,
        initialData,
        slotProps,
    };
};

export const useRaurusEditableRender = (
    options: EditableBindingOptions,
    tag: string
) => {
    const binding = useRaurusEditable(options);

    const rendered = computed(() =>
        resolveInitialRender(binding.initialData.value, tag)
    );

    return { ...binding, rendered };
};

export const resolveEditableContent = (
    rendered: PlaceholderRender | undefined,
    authored: VNodeChild
) => (rendered?.html === undefined ? (rendered?.text ?? authored) : undefined);

const isString = (value: unknown): value is string => typeof value === "string";

const isVNodeArray = (value: unknown): value is VNodeArrayChildren =>
    Array.isArray(value);

export const authoredFromTarget = (
    target: { readonly children?: unknown } | undefined,
    children: VNodeChild
) => {
    const raw = target?.children;

    if (isVNodeArray(raw)) {
        return raw;
    }

    return isString(raw) ? raw : children;
};

interface RaurusEditablePartProps {
    tag: string;
    slotProps: EditableSlotProps;
    elementProps: EditablePropsMap;
    content?: VNodeChild;
}

export const RaurusEditablePart = defineComponent<RaurusEditablePartProps>(
    (props) =>
        usePart(
            raurus,
            "editable",
            () => props.slotProps,
            () => props.elementProps,
            { tag: props.tag, children: () => props.content }
        ),
    {
        inheritAttrs: false,
        props: {
            tag: { type: String, required: true },
            slotProps: { type: null, required: true },
            elementProps: { type: null, required: true },
            content: { type: null, default: undefined },
        },
    }
);
