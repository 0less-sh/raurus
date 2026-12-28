import type { RaurusTranslator } from "@raurus/shared";
import type { ChangeDetails } from "@ui-sdk/core";

import type { Data } from "@/placeholders";

import type {
    EditingChangeReason,
    EditModeChangeReason,
    PlaceholderChangeReason,
    SaveRequestReason,
    SaveStatus,
    SelectedChangeReason,
} from "./constants";

export type {
    EditingChangeReason,
    EditModeChangeReason,
    PlaceholderChangeReason,
    SaveRequestReason,
    SaveStatus,
    SelectedChangeReason,
} from "./constants";

export interface SaveRequestDetails {
    reason: SaveRequestReason;
}

export type SaveHandler = (details: SaveRequestDetails) => void | Promise<void>;

/** Return `false` when the handler published nothing (a no-op). */
// oxlint-disable-next-line typescript/no-invalid-void-type -- void handlers and boolean no-op results share one callback type
export type PublishHandler = () => boolean | void | Promise<boolean | void>;

export type ImageResolver = (file: File) => string | Promise<string>;

export type PlaceholderListener = (id: string, data: Data | undefined) => void;

export interface RaurusOptions {
    enableEdit?: boolean;
    /** Whether the current viewer may enter Edit mode (from a server session). */
    canEdit?: boolean;
    /** URL opened by the Drawer's dashboard link. Defaults to `/_raurus`. */
    dashboardUrl?: string;
    /** Whether an Admin surface exists for the Drawer Dashboard link and logout form. Defaults to true. */
    hasAdminSurface?: boolean;
    /** Hint copy shown in the Drawer when a Placeholder is selected. */
    drawerHint?: string;
    /** Resolved UI locale. Used by bindings to re-sync localized copy. */
    locale?: string;
    /** Locale-bound Raurus UI copy translator. Defaults to the English catalog. */
    translator?: RaurusTranslator;
    /** Visible save status shown in the Drawer. Defaults to `idle`. */
    saveStatus?: SaveStatus;
    /** Called when the Drawer saves draft changes or exits Edit mode; throw to keep the Drawer open. */
    onSave?: SaveHandler;
    /** Called when the Drawer publishes changes; return `false` for a no-op. Throw to keep the Drawer open. */
    onPublish?: PublishHandler;
    /** Whether saved Draft changes exist to publish. Defaults to true. */
    publishable?: boolean;
    /** Whether a saved Draft differs from the Published page; shows the launcher cue. Defaults to false. */
    hasUnpublishedDraft?: boolean;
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
    canEdit: boolean;
    hasAdminSurface: boolean;
    drawerHint: string;
    locale: string | null;
    translator: RaurusTranslator;
    saveStatus: SaveStatus;
    publishable: boolean;
    hasUnpublishedDraft: boolean;
}

export interface EditableProps {
    placeholderId?: string;
    plainText?: boolean;
}

export interface RaurusApi {
    getEditMode: () => boolean;
    setEditMode: (value: boolean, event?: Event) => boolean;
    getCanEdit: () => boolean;
    getDashboardUrl: () => string;
    getSaveStatus: () => SaveStatus;
    canSave: () => boolean;
    requestSave: (reason?: SaveRequestReason) => Promise<void>;
    canPublish: () => boolean;
    /** Resolves `true` when a new Published page was written, `false` for a no-op. */
    requestPublish: () => Promise<boolean>;
    exitEditMode: (event?: Event) => Promise<boolean>;
    getSelectedId: () => string | null;
    select: (id: string, event?: Event) => void;
    deselect: (event?: Event) => void;
    getEditingId: () => string | null;
    startEditing: (id: string, event?: Event) => void;
    stopEditing: (event?: Event) => void;
    getById: (id: string) => Data | undefined;
    /** Initial Placeholder value from provider options, before draft/page updates. */
    getInitialPlaceholder: (id: string) => Data | undefined;
    getPlaceholderIds: () => string[];
    replacePlaceholders: (next: Map<string, Data>) => void;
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
