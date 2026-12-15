import type { ChangeDetails } from "@ui-sdk/core";

import type { Data } from "../placeholders";

export type EditModeChangeReason = "press" | "imperative";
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
    upsertPlaceholder: (id: string, data: Data) => void;
    registerPlaceholder: (id: string, innerHTML: string) => void;
    handleClick: (id: string, event: Event, el?: HTMLElement) => void;
    handleFocusOut: (id: string, event: Event) => void;
    handleMouseEnter: (id: string) => void;
    handleMouseLeave: (id: string) => void;
    elementOf: (id: string) => HTMLElement | undefined;
}
