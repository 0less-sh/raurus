import type { RaurusOptions } from "./types";

export const toRaurusOptions = (options: {
    [K in keyof RaurusOptions]?: RaurusOptions[K] | undefined;
}) => {
    const result: RaurusOptions = {};

    if (options.enableEdit !== undefined) {
        result.enableEdit = options.enableEdit;
    }

    if (options.canEdit !== undefined) {
        result.canEdit = options.canEdit;
    }

    if (options.dashboardUrl !== undefined) {
        result.dashboardUrl = options.dashboardUrl;
    }

    if (options.hasAdminSurface !== undefined) {
        result.hasAdminSurface = options.hasAdminSurface;
    }

    if (options.drawerHint !== undefined) {
        result.drawerHint = options.drawerHint;
    }

    if (options.saveStatus !== undefined) {
        result.saveStatus = options.saveStatus;
    }

    if (options.onSave !== undefined) {
        result.onSave = options.onSave;
    }

    if (options.onPublish !== undefined) {
        result.onPublish = options.onPublish;
    }

    if (options.publishable !== undefined) {
        result.publishable = options.publishable;
    }

    if (options.hasUnpublishedDraft !== undefined) {
        result.hasUnpublishedDraft = options.hasUnpublishedDraft;
    }

    if (options.initialPlaceholders !== undefined) {
        result.initialPlaceholders = options.initialPlaceholders;
    }

    if (options.onEditModeChange !== undefined) {
        result.onEditModeChange = options.onEditModeChange;
    }

    if (options.onSelectedChange !== undefined) {
        result.onSelectedChange = options.onSelectedChange;
    }

    if (options.onEditingChange !== undefined) {
        result.onEditingChange = options.onEditingChange;
    }

    if (options.onPlaceholderChange !== undefined) {
        result.onPlaceholderChange = options.onPlaceholderChange;
    }

    if (options.resolveImage !== undefined) {
        result.resolveImage = options.resolveImage;
    }

    return result;
};
