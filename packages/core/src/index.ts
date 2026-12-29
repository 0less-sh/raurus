import "./styles/index.css";

export {
    RaurusDrawerElement,
    RaurusEditableElement,
    RaurusIdTooltipElement,
    RaurusLauncherElement,
    RaurusProviderElement,
} from "./elements";

export { raurus } from "./raurus";

export {
    PLACEHOLDER_TYPE_ENUM,
    PLACEHOLDER_TYPES,
} from "./placeholders/constants";

export type { PlaceholderType } from "./placeholders/constants";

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
} from "./raurus/constants";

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
} from "./raurus/slots/constants";

export type { DrawerMode, DrawerSide } from "./raurus/slots/constants";

export { resolvePlaceholderRender } from "./placeholders";

export type { PlaceholderRender } from "./placeholders";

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
} from "./raurus";

export type {
    Data,
    ImageContent,
    LinkContent,
    TextContent,
} from "./placeholders";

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
} from "./page-paths";

export type {
    RaurusHrefContext,
    RaurusLocalizedPagePathsOptions,
    RaurusLocalePrefixMode,
    RaurusPagePaths,
    RaurusPagePathsOptions,
    RaurusUrlContext,
} from "./page-paths";
