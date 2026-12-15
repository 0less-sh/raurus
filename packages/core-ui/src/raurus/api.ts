import { createChange, createSelection, elements } from "@ui-sdk/core";
import type { PrimitiveContext } from "@ui-sdk/core";

import type { Data } from "@/placeholders";

import type {
    EditableProps,
    EditingChangeReason,
    RaurusApi,
    RaurusOptions,
    RaurusState,
    SelectedChangeReason,
} from "./types";

type RaurusContext = PrimitiveContext<RaurusOptions, RaurusState, string>;

export const createRaurusApi = (context: RaurusContext): RaurusApi => {
    const { store } = context;
    const change = createChange(context);
    const placeholders =
        context.options().initialPlaceholders ?? new Map<string, Data>();
    let lastEnableEdit = context.options().enableEdit;

    context.onOptions((options) => {
        if (lastEnableEdit !== undefined && options.enableEdit === undefined) {
            store.set({ editMode: false });
        }

        lastEnableEdit = options.enableEdit;
    });

    const selection = createSelection<
        RaurusOptions,
        RaurusState,
        "selected",
        SelectedChangeReason
    >(context, {
        key: "selected",
        set: (value, details) => change("selected", value, details),
        order: () =>
            elements<EditableProps>(context, "editable").map(
                ({ key, props }) => props.placeholderId ?? key
            ),
        multiple: () => false,
    });

    const setEditing = (
        id: string | null,
        reason: EditingChangeReason,
        event?: Event
    ) => {
        if (store.get().editing === id) {
            return;
        }

        change("editing", id, { reason, event });
    };

    const select = (id: string, event?: Event) => {
        const reason: SelectedChangeReason = event
            ? "item-press"
            : "imperative";
        selection.choose(id, event ? { reason, event } : { reason });
        setEditing(null, reason, event);
    };

    const deselect = (event?: Event) => {
        const reason: SelectedChangeReason = event
            ? "outside-press"
            : "imperative";

        if ((store.get().selected[0] ?? null) !== null) {
            change("selected", [], { reason, event });
        }

        setEditing(null, reason, event);
    };

    const startEditing = (id: string, event?: Event) => {
        const reason: EditingChangeReason = event ? "item-press" : "imperative";

        if (store.get().selected[0] !== id) {
            selection.choose(id, event ? { reason, event } : { reason });
        }

        change("editing", id, { reason, event });
    };

    const stopEditing = (event?: Event) => {
        const reason: EditingChangeReason = event ? "focus-out" : "imperative";
        setEditing(null, reason, event);
    };

    return {
        getEditMode: () => store.get().editMode,
        setEditMode: (value: boolean, event?: Event) => {
            if (context.options().enableEdit !== undefined) {
                return false;
            }

            return change("editMode", value, {
                reason: event ? "press" : "imperative",
                event,
            });
        },
        getSelectedId: () => store.get().selected[0] ?? null,
        select,
        deselect,
        getEditingId: () => store.get().editing,
        startEditing,
        stopEditing,
        getById: (id: string) => placeholders.get(id),
        upsertPlaceholder: (id: string, data: Data) => {
            placeholders.set(id, data);
        },
        registerPlaceholder: (id: string, innerHTML: string) => {
            if (placeholders.has(id)) {
                return;
            }

            placeholders.set(id, {
                placeholder_id: id,
                type: "text",
                content: innerHTML,
            });
        },
        handleClick: (id: string, event: Event, el?: HTMLElement) => {
            const state = store.get();
            if (!state.editMode) {
                return;
            }

            if (el?.tagName === "A") {
                event.preventDefault();
            }

            if (state.selected[0] !== id) {
                select(id, event);
                return;
            }

            if (state.editing !== id) {
                startEditing(id, event);
            }
        },
        handleFocusOut: (id: string, event: Event) => {
            if (store.get().editing === id) {
                stopEditing(event);
            }
        },
        handleMouseEnter: (id: string) => {
            const state = store.get();
            if (!state.editMode || state.hoveredId === id) {
                return;
            }

            store.set({ hoveredId: id });
        },
        handleMouseLeave: (id: string) => {
            if (store.get().hoveredId !== id) {
                return;
            }

            store.set({ hoveredId: null });
        },
        elementOf: (id: string) =>
            elements<EditableProps>(context, "editable").find(
                ({ key, props }) => (props.placeholderId ?? key) === id
            )?.el,
    };
};
