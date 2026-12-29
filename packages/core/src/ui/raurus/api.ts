import {
    createChange,
    createSelection,
    dispatch,
    elements,
} from "@ui-sdk/core";
import type { PrimitiveContext } from "@ui-sdk/core";

import type { Data } from "@/ui/placeholders";
import { PLACEHOLDER_TYPE_ENUM } from "@/ui/placeholders/constants";
import {
    applyPlaceholderData,
    readPlaceholderData,
    samePlaceholderData,
} from "@/ui/placeholders/data";

import {
    DEFAULT_DASHBOARD_URL,
    EDITING_CHANGE_REASON_ENUM,
    EDIT_MODE_CHANGE_REASON_ENUM,
    PLACEHOLDER_CHANGE_REASON_ENUM,
    SAVE_REQUEST_REASON_ENUM,
    SELECTED_CHANGE_REASON_ENUM,
} from "./constants";
import type {
    EditableProps,
    EditingChangeReason,
    PlaceholderChangeReason,
    PlaceholderListener,
    RaurusApi,
    PublishHandler,
    RaurusOptions,
    RaurusState,
    SaveHandler,
    SaveRequestReason,
    SelectedChangeReason,
} from "./types";

type RaurusContext = PrimitiveContext<RaurusOptions, RaurusState, string>;

const isStringResult = (result: FileReader["result"]): result is string =>
    typeof result === "string";

const isHandlerFunction = (
    value: SaveHandler | PublishHandler | undefined
): value is SaveHandler | PublishHandler => typeof value === "function";

const readFileAsDataUrl = async (file: File) => {
    const { promise, resolve, reject } = Promise.withResolvers<string>();
    const reader = new FileReader();

    reader.addEventListener("load", () => {
        if (isStringResult(reader.result)) {
            resolve(reader.result);

            return;
        }

        reject(new Error("Unable to read image file as a data URL."));
    });

    reader.addEventListener("error", () => {
        reject(reader.error ?? new Error("Unable to read image file."));
    });

    reader.readAsDataURL(file);

    return await promise;
};

export const createRaurusApi: (context: RaurusContext) => RaurusApi = (
    context
) => {
    const { store } = context;
    const change = createChange(context);
    const { initialPlaceholders } = context.options();

    const initialPlaceholdersMap: ReadonlyMap<string, Data> | undefined =
        initialPlaceholders === undefined
            ? undefined
            : new Map(initialPlaceholders);

    const placeholders: Map<string, Data> =
        initialPlaceholdersMap === undefined
            ? new Map<string, Data>()
            : new Map(initialPlaceholdersMap);

    const authoredPlaceholders = new Map<string, Data>();
    const placeholderListeners = new Set<PlaceholderListener>();
    let lastEnableEdit = context.options().enableEdit;
    let lastCanEdit = context.options().canEdit === true;

    context.onOptions((options) => {
        if (lastEnableEdit !== undefined && options.enableEdit === undefined) {
            store.set({ editMode: false });
        }

        lastEnableEdit = options.enableEdit;

        const canEdit = options.canEdit === true;

        if (lastCanEdit && !canEdit) {
            store.set({
                editMode: false,
                selected: [],
                editing: null,
                hoveredId: null,
            });
        }

        lastCanEdit = canEdit;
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
            ? SELECTED_CHANGE_REASON_ENUM.ITEM_PRESS
            : SELECTED_CHANGE_REASON_ENUM.IMPERATIVE;

        selection.choose(id, event ? { reason, event } : { reason });
        setEditing(null, reason, event);
    };

    const deselect = (event?: Event) => {
        const reason: SelectedChangeReason = event
            ? SELECTED_CHANGE_REASON_ENUM.OUTSIDE_PRESS
            : SELECTED_CHANGE_REASON_ENUM.IMPERATIVE;

        if ((store.get().selected[0] ?? null) !== null) {
            change("selected", [], { reason, event });
        }

        setEditing(null, reason, event);
    };

    const startEditing = (id: string, event?: Event) => {
        const reason: EditingChangeReason = event
            ? EDITING_CHANGE_REASON_ENUM.ITEM_PRESS
            : EDITING_CHANGE_REASON_ENUM.IMPERATIVE;

        if (store.get().selected[0] !== id) {
            selection.choose(id, event ? { reason, event } : { reason });
        }

        change("editing", id, { reason, event });
    };

    const stopEditing = (event?: Event) => {
        const reason: EditingChangeReason = event
            ? EDITING_CHANGE_REASON_ENUM.FOCUS_OUT
            : EDITING_CHANGE_REASON_ENUM.IMPERATIVE;

        setEditing(null, reason, event);
    };

    const syncElements = (id: string, data: Data) => {
        for (const part of elements<EditableProps>(context, "editable")) {
            const partId = part.props.placeholderId ?? part.key;

            if (partId === id && part.el !== undefined) {
                applyPlaceholderData(part.el, data);
            }
        }
    };

    function optionHandler(key: "onSave"): SaveHandler | undefined;
    function optionHandler(key: "onPublish"): PublishHandler | undefined;
    function optionHandler(key: "onSave" | "onPublish") {
        const options = context.options();
        const handler = Object.hasOwn(options, key) ? options[key] : undefined;

        return isHandlerFunction(handler) ? handler : undefined;
    }

    const requestSave = async (
        reason: SaveRequestReason = SAVE_REQUEST_REASON_ENUM.BUTTON
    ) => {
        const handler = optionHandler("onSave");

        if (handler !== undefined) {
            await handler({ reason });
        }
    };

    const requestPublish = async () => {
        const handler = optionHandler("onPublish");

        if (handler === undefined) {
            return false;
        }

        const result = await handler();

        return result !== false;
    };

    const setEditMode = (value: boolean, event?: Event) => {
        if (context.options().enableEdit !== undefined) {
            return false;
        }

        return change("editMode", value, {
            reason: event
                ? EDIT_MODE_CHANGE_REASON_ENUM.PRESS
                : EDIT_MODE_CHANGE_REASON_ENUM.IMPERATIVE,
            event,
        });
    };

    const setPlaceholder = (
        id: string,
        data: Data,
        reason: PlaceholderChangeReason,
        event?: Event
    ) => {
        const previous = placeholders.get(id);

        if (samePlaceholderData(previous, data)) {
            return;
        }

        const details = event === undefined ? { reason } : { reason, event };

        const canceled = dispatch(
            context,
            "onPlaceholderChange",
            data,
            details
        );

        if (canceled) {
            return;
        }

        if (
            reason === PLACEHOLDER_CHANGE_REASON_ENUM.CAPTURE &&
            !authoredPlaceholders.has(id)
        ) {
            authoredPlaceholders.set(id, data);
        }

        placeholders.set(id, data);
        syncElements(id, data);

        for (const listener of placeholderListeners) {
            listener(id, data);
        }
    };

    return {
        getEditMode: () => store.get().editMode,
        setEditMode,
        getCanEdit: () => store.get().canEdit,
        getDashboardUrl: () => {
            const configured = context.options().dashboardUrl?.trim();

            return configured !== undefined && configured.length > 0
                ? configured
                : DEFAULT_DASHBOARD_URL;
        },
        getSaveStatus: () => store.get().saveStatus,
        canSave: () => context.options().onSave !== undefined,
        requestSave,
        canPublish: () => optionHandler("onPublish") !== undefined,
        requestPublish,
        exitEditMode: async (event?: Event) => {
            await requestSave(SAVE_REQUEST_REASON_ENUM.EXIT);
            stopEditing(event);
            deselect(event);

            return setEditMode(false, event);
        },
        getSelectedId: () => store.get().selected[0] ?? null,
        select,
        deselect,
        getEditingId: () => store.get().editing,
        startEditing,
        stopEditing,
        getById: (id: string) => placeholders.get(id),
        getInitialPlaceholder: (id: string) => initialPlaceholdersMap?.get(id),
        getPlaceholderIds: () =>
            elements<EditableProps>(context, "editable").map(
                ({ key, props }) => props.placeholderId ?? key
            ),
        upsertPlaceholder: (
            id: string,
            data: Data,
            reason: PlaceholderChangeReason = PLACEHOLDER_CHANGE_REASON_ENUM.IMPERATIVE,
            event?: Event
        ) => {
            setPlaceholder(id, data, reason, event);
        },
        registerPlaceholder: (id: string, innerHTML: string) => {
            if (placeholders.has(id)) {
                return;
            }

            setPlaceholder(
                id,
                {
                    placeholder_id: id,
                    type: PLACEHOLDER_TYPE_ENUM.TEXT,
                    content: innerHTML,
                },
                PLACEHOLDER_CHANGE_REASON_ENUM.IMPERATIVE
            );
        },
        subscribePlaceholders: (listener: PlaceholderListener) => {
            placeholderListeners.add(listener);

            return () => {
                placeholderListeners.delete(listener);
            };
        },
        replacePlaceholders: (next) => {
            const changedIds = new Set(placeholders.keys());
            placeholders.clear();

            for (const [id, data] of next) {
                placeholders.set(id, data);
                changedIds.add(id);
            }

            for (const part of elements<EditableProps>(context, "editable")) {
                const id = part.props.placeholderId ?? part.key;

                if (part.el === undefined) {
                    continue;
                }

                const data = placeholders.get(id);

                if (data === undefined) {
                    const authored = authoredPlaceholders.get(id);

                    const fallback =
                        authored ?? readPlaceholderData(part.el, id);

                    placeholders.set(id, fallback);
                    applyPlaceholderData(part.el, fallback);
                    changedIds.add(id);
                    continue;
                }

                applyPlaceholderData(part.el, data);
            }

            for (const id of changedIds) {
                const data = placeholders.get(id);

                for (const listener of placeholderListeners) {
                    listener(id, data);
                }
            }
        },
        resolveImage: async (file: File) => {
            const resolver = context.options().resolveImage;

            if (resolver) {
                return await resolver(file);
            }

            return await readFileAsDataUrl(file);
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
