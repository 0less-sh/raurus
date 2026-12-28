import {
    defaultRaurusTranslator,
    RAURUS_MESSAGE_KEY_ENUM,
    translateRaurusMessage,
} from "@raurus/shared";
import type { RaurusTranslator } from "@raurus/shared";
import { definePrimitive } from "@ui-sdk/core";

import { createRaurusApi } from "./api";
import { SAVE_STATUS_ENUM, SAVE_STATUSES } from "./constants";
import type { SaveStatus } from "./constants";
import { createSlots } from "./slots";
import type { RaurusOptions, RaurusState } from "./types";

export type {
    EditableProps,
    EditModeChangeReason,
    EditingChangeReason,
    ImageResolver,
    PlaceholderChangeReason,
    PlaceholderListener,
    PublishHandler,
    RaurusApi,
    RaurusOptions,
    RaurusState,
    SaveHandler,
    SaveRequestDetails,
    SaveRequestReason,
    SaveStatus,
    SelectedChangeReason,
} from "./types";

const isSaveStatus = (value: string | undefined): value is SaveStatus =>
    SAVE_STATUSES.some((status) => status === value);

const normalizeSaveStatus = (value: string | undefined) =>
    isSaveStatus(value) ? value : SAVE_STATUS_ENUM.IDLE;

const resolveTranslator = (translator: RaurusTranslator | undefined) =>
    translator ?? defaultRaurusTranslator;

const resolveDrawerHint = (
    options: Pick<RaurusOptions, "drawerHint" | "translator">
) =>
    options.drawerHint ??
    translateRaurusMessage(
        resolveTranslator(options.translator),
        RAURUS_MESSAGE_KEY_ENUM.DRAWER_HINT
    );

const createRaurusState: (options: RaurusOptions) => RaurusState = (
    options
) => {
    const translator = resolveTranslator(options.translator);

    return {
        editMode: options.enableEdit ?? false,
        selected: [],
        editing: null,
        hoveredId: null,
        canEdit: options.canEdit ?? false,
        hasAdminSurface: options.hasAdminSurface ?? true,
        drawerHint: resolveDrawerHint({ ...options, translator }),
        locale: options.locale ?? null,
        translator,
        saveStatus: normalizeSaveStatus(options.saveStatus),
        publishable: options.publishable ?? true,
        hasUnpublishedDraft: options.hasUnpublishedDraft ?? false,
    };
};

export const raurus = definePrimitive({
    name: "raurus",
    options: {
        enableEdit: "boolean",
        canEdit: "boolean",
        dashboardUrl: "string",
        hasAdminSurface: "boolean",
        drawerHint: "string",
        locale: "string",
        translator: "value",
        saveStatus: "string",
        onSave: "value",
        onPublish: "value",
        publishable: "boolean",
        hasUnpublishedDraft: "boolean",
        initialPlaceholders: "value",
        onEditModeChange: "callback",
        onSelectedChange: "callback",
        onEditingChange: "callback",
        onPlaceholderChange: "callback",
        resolveImage: "value",
    },
    state: createRaurusState,
    sync: (options) => {
        const translator = resolveTranslator(options.translator);

        const synced = {
            canEdit: options.canEdit ?? false,
            hasAdminSurface: options.hasAdminSurface ?? true,
            drawerHint: resolveDrawerHint({ ...options, translator }),
            locale: options.locale ?? null,
            translator,
            saveStatus: normalizeSaveStatus(options.saveStatus),
            publishable: options.publishable ?? true,
            hasUnpublishedDraft: options.hasUnpublishedDraft ?? false,
        };

        if (options.enableEdit === undefined) {
            return synced;
        }

        return { editMode: options.enableEdit, ...synced };
    },
    api: (context) => createRaurusApi(context),
    slots: (slot) => createSlots(slot),
});
