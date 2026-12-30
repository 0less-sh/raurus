"use client";

export {
    EDITABLE_TEXT_TAGS,
    EDITABLE_TEXT_TAG_ENUM,
} from "./components/constants";

export {
    DEFAULT_ADMIN_PATH,
    DEFAULT_API_PATH,
    DEFAULT_DEBOUNCE_MS,
    PAGE_LOAD_SOURCES,
    PAGE_LOAD_SOURCE_ENUM,
} from "./hooks/constants";

export type { PageLoadSource } from "./hooks/constants";

export {
    DEFAULT_DASHBOARD_URL,
    DEFAULT_DRAWER_HINT,
    DRAWER_DEFAULT_HEIGHT,
    DRAWER_DEFAULT_WIDTH,
    DRAWER_GAP,
    DRAWER_MARGIN,
    DRAWER_MIN_HEIGHT,
    DRAWER_MIN_WIDTH,
    DRAWER_MODES,
    DRAWER_MODE_ENUM,
    DRAWER_MODE_STORAGE_KEY,
    DRAWER_POSITION_STORAGE_KEY,
    DRAWER_SIDES,
    DRAWER_SIDE_ENUM,
    DRAWER_SIZE_STORAGE_KEY,
    EDITING_CHANGE_REASON_ENUM,
    EDITING_CHANGE_REASONS,
    EDIT_MODE_CHANGE_REASON_ENUM,
    EDIT_MODE_CHANGE_REASONS,
    PLACEHOLDER_CHANGE_REASON_ENUM,
    PLACEHOLDER_CHANGE_REASONS,
    PLACEHOLDER_TYPES,
    PLACEHOLDER_TYPE_ENUM,
    SAVE_REQUEST_REASON_ENUM,
    SAVE_REQUEST_REASONS,
    SAVE_STATUS_ENUM,
    SAVE_STATUSES,
    SELECTED_CHANGE_REASON_ENUM,
    SELECTED_CHANGE_REASONS,
} from "@raurus/core";

export type { DrawerMode, DrawerSide, PlaceholderType } from "@raurus/core";

export { RaurusDrawer } from "./components/drawer";

export type { RaurusDrawerProps } from "./components/drawer";

export { RaurusEditable } from "./components/editable";

export type { RaurusEditableProps } from "./components/editable";

export { RaurusEditableImage } from "./components/editable-image";

export type { RaurusEditableImageProps } from "./components/editable-image";

export { RaurusEditableLink } from "./components/editable-link";

export type { RaurusEditableLinkProps } from "./components/editable-link";

export { RaurusEditableText } from "./components/editable-text";

export type {
    RaurusEditableTextProps,
    RaurusEditableTextTag,
} from "./components/editable-text";

export { RaurusIdTooltip } from "./components/id-tooltip";

export type { RaurusIdTooltipProps } from "./components/id-tooltip";

export { RaurusLauncher } from "./components/launcher";

export type { RaurusLauncherProps } from "./components/launcher";

export { RaurusPageProvider } from "./components/raurus-page-provider";

export type { RaurusPageProviderProps } from "./components/raurus-page-provider";

export { RaurusProvider, useRaurus } from "./components/provider";

export type {
    RaurusContextValue,
    RaurusProviderProps,
} from "./components/provider";

export { normalizePathname, usePathname } from "./hooks/use-pathname";

export {
    createCookieLocaleRaurusPagePaths,
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
    normalizePageId,
} from "@raurus/core/page-paths";

export type {
    RaurusHrefContext,
    RaurusLocalizedPagePathsOptions,
    RaurusPagePaths,
    RaurusPagePathsOptions,
    RaurusUrlContext,
} from "@raurus/core/page-paths";

export {
    applyDocumentTheme,
    getDocumentTheme,
    isTheme,
    readStoredTheme,
    THEME_ATTRIBUTE,
    THEME_ENUM,
    THEME_STORAGE_KEY,
    THEMES,
    toggleTheme,
    writeStoredTheme,
} from "@raurus/core";

export type { Theme } from "@raurus/core";

export { useRaurusPage } from "./hooks/use-raurus-page";

export type {
    RaurusPageSnapshot,
    UseRaurusPageOptions,
    UseRaurusPageResult,
} from "./hooks/use-raurus-page";

export type {
    Data,
    EditModeChangeReason,
    EditableProps,
    EditingChangeReason,
    ImageContent,
    ImageResolver,
    LinkContent,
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
    TextContent,
} from "@raurus/core";
