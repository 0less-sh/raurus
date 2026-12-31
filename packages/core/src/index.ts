import "./ui/styles/index.css";

export {
    RaurusDrawerElement,
    RaurusEditableElement,
    RaurusIdTooltipElement,
    RaurusLauncherElement,
    RaurusProviderElement,
} from "./ui/elements";

export { raurus } from "./ui/raurus";

export {
    EDITABLE_TEXT_TAGS,
    EDITABLE_TEXT_TAG_ENUM,
} from "./ui/editable/constants";

export type { RaurusEditableTextTag } from "./ui/editable/constants";

export {
    PLACEHOLDER_TYPE_ENUM,
    PLACEHOLDER_TYPES,
} from "./ui/placeholders/constants";

export type { PlaceholderType } from "./ui/placeholders/constants";

export {
    DEFAULT_DASHBOARD_URL,
    DEFAULT_DRAWER_HINT,
    EDITING_CHANGE_REASON_ENUM,
    EDITING_CHANGE_REASONS,
    EDIT_MODE_CHANGE_REASON_ENUM,
    EDIT_MODE_CHANGE_REASONS,
    PLACEHOLDER_CHANGE_REASON_ENUM,
    PLACEHOLDER_CHANGE_REASONS,
    SAVE_REQUEST_REASON_ENUM,
    SAVE_REQUEST_REASONS,
    SAVE_STATUS_ENUM,
    SAVE_STATUSES,
    SELECTED_CHANGE_REASON_ENUM,
    SELECTED_CHANGE_REASONS,
} from "./ui/raurus/constants";

export {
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
    DRAWER_SIDE_ENUM,
    DRAWER_SIDES,
    DRAWER_SIZE_STORAGE_KEY,
} from "./ui/raurus/slots/constants";

export type { DrawerMode, DrawerSide } from "./ui/raurus/slots/constants";

export {
    applyPlaceholderAttributes,
    clonePlaceholderData,
    isSafePlaceholderUrl,
    parsePlaceholderData,
    PLACEHOLDER_ALLOWED_LINK_SCHEMES,
    PLACEHOLDER_ID_MAX_LENGTH,
    PLACEHOLDER_IMAGE_DATA_URL_PATTERN,
    PLACEHOLDER_URL_SCHEME_PATTERN,
    placeholderListsEqual,
    placeholderMapsEqual,
    readPlaceholderUrlScheme,
    resolvePlaceholderRender,
    samePlaceholderData,
    toPlaceholderMap,
} from "./ui/placeholders";

export type {
    PlaceholderInput,
    PlaceholderPayload,
    PlaceholderRender,
} from "./ui/placeholders";

export {
    createRaurusContextValue,
    createRaurusPlaceholderRegistry,
    toRaurusOptions,
} from "./ui/raurus";

export type {
    RaurusContextValue,
    RaurusPlaceholderRegistry,
} from "./ui/raurus";

export { isDev } from "./util/dev";

export { getBrowserPathname, subscribePathname } from "./util/pathname";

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
} from "./ui/raurus";

export type {
    Data,
    ImageContent,
    LinkContent,
    TextContent,
} from "./ui/placeholders";

export {
    createCookieLocaleRaurusPagePaths,
    createLocaleQualifiedRaurusPagePaths,
    createRaurusPagePaths,
    createSharedLocaleRaurusPagePaths,
    getRaurusPathname,
    joinLocalePageId,
    normalizeBasePath,
    normalizePageId,
    stripBasePath,
    stripRaurusQueryAndHash,
    withBasePath,
} from "./util/page-paths";

export type {
    RaurusHrefContext,
    RaurusLocalizedPagePathsOptions,
    RaurusLocalePrefixMode,
    RaurusPagePaths,
    RaurusPagePathsOptions,
    RaurusUrlContext,
} from "./util/page-paths";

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
} from "./util/theme";

export type { Theme } from "./util/theme";
