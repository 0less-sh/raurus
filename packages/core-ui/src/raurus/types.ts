import type { ChangeDetails } from "@ui-sdk/core";

import type { Data } from "@/placeholders";

export type EditModeChangeReason = "press" | "imperative";
export type PlaceholderChangeReason = "editable" | "drawer" | "imperative";
export type ImageResolver = (file: File) => string | Promise<string>;
export type PlaceholderListener = (id: string, data: Data | undefined) => void;
export type SelectedChangeReason =
    | "item-press"
    | "imperative"
    | "outside-press";
export type EditingChangeReason =
    | "item-press"
    | "focus-out"
    | "outside-press"
    | "imperative";

export interface RaurusOptions {
    enableEdit?: boolean;
    initialPlaceholders?: Map<string, Data>;
    onEditModeChange?: (
        editMode: boolean,
        details: ChangeDetails<EditModeChangeReason>
    ) => void;
    onSelectedChange?: (
        selected: string[],
        details: ChangeDetails<SelectedChangeReason>
    ) => void;
    onEditingChange?: (
        editingId: string | null,
        details: ChangeDetails<EditingChangeReason>
    ) => void;
    onPlaceholderChange?: (
        data: Data,
        details: ChangeDetails<PlaceholderChangeReason>
    ) => void;
    /**
     * Resolves an imported image file to a URL for the image placeholder.
     * Defaults to reading the file as a local data URL; provide a callback to
     * upload the file or fetch a URL later.
     */
    resolveImage?: ImageResolver;
}

export interface RaurusState {
    editMode: boolean;
    selected: string[];
    editing: string | null;
    hoveredId: string | null;
}

export interface EditableProps {
    placeholderId?: string;
    plainText?: boolean;
}

export interface RaurusApi {
    getEditMode: () => boolean;
    setEditMode: (value: boolean, event?: Event) => boolean;
    getSelectedId: () => string | null;
    select: (id: string, event?: Event) => void;
    deselect: (event?: Event) => void;
    getEditingId: () => string | null;
    startEditing: (id: string, event?: Event) => void;
    stopEditing: (event?: Event) => void;
    getById: (id: string) => Data | undefined;
    upsertPlaceholder: (
        id: string,
        data: Data,
        reason?: PlaceholderChangeReason,
        event?: Event
    ) => void;
    registerPlaceholder: (id: string, innerHTML: string) => void;
    subscribePlaceholders: (listener: PlaceholderListener) => () => void;
    resolveImage: (file: File) => Promise<string>;
    elementOf: (id: string) => HTMLElement | undefined;
    handleClick: (id: string, event: Event, el?: HTMLElement) => void;
    handleFocusOut: (id: string, event: Event) => void;
    handleMouseEnter: (id: string) => void;
    handleMouseLeave: (id: string) => void;
}
