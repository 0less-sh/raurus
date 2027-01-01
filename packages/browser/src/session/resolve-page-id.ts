import { createRaurusPagePaths } from "@raurus/core/page-paths";
import type { RaurusPagePaths } from "@raurus/core/page-paths";

import { normalizeBrowserPageId } from "@/page-id";

const DEFAULT_PAGE_PATHS = createRaurusPagePaths();

export interface BrowserPageIdResolutionOptions {
    pageId?: string;
    pagePaths?: RaurusPagePaths;
    locale?: string;
}

export const resolveBrowserPageId = (
    options: BrowserPageIdResolutionOptions,
    pathname: string
) =>
    normalizeBrowserPageId(
        options.pageId ??
            (options.pagePaths ?? DEFAULT_PAGE_PATHS).resolvePageId(
                options.locale === undefined
                    ? { pathname }
                    : { locale: options.locale, pathname }
            )
    );
