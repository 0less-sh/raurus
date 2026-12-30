const OPTIONAL_CATCH_ALL_SEGMENT = /^\[\[\.\.\.(?<name>[^\]]+)\]\]$/u;
const CATCH_ALL_SEGMENT = /^\[\.\.\.(?<name>[^\]]+)\]$/u;
const DYNAMIC_TOKEN = /\[(?<name>[^\]]+)\]/gu;
const RENDER_OPTIONAL_CATCH_ALL = /\/\[\[\.\.\.(?<name>[^\]]+)\]\]/gu;
const RENDER_CATCH_ALL = /\/\[\.\.\.(?<name>[^\]]+)\]/gu;
const RENDER_DYNAMIC_TOKEN = /\[(?<name>[^\]]+)\]/gu;

const RENDER_ORIGIN = "http://raurus.local";

export interface CompiledRouteTemplate {
    regex: RegExp;
    paramNames: readonly string[];
}

export type RouteTemplateParams = Readonly<Record<string, string>>;

const escapeRegExp = (value: string) =>
    value.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");

export const splitRouteTemplate = (template: string) => {
    const normalized = template.startsWith("/") ? template : `/${template}`;

    const trimmed =
        normalized.length > 1 ? normalized.replace(/\/+$/u, "") : normalized;

    if (trimmed === "/") {
        return [];
    }

    return trimmed.slice(1).split("/");
};

const compileSegment = (segment: string, paramNames: string[]) => {
    const optionalCatchAll = OPTIONAL_CATCH_ALL_SEGMENT.exec(segment);

    if (optionalCatchAll !== null) {
        const { name } = optionalCatchAll.groups ?? {};

        if (name === undefined) {
            return null;
        }

        paramNames.push(name);

        return "(?:/(.*))?";
    }

    const catchAll = CATCH_ALL_SEGMENT.exec(segment);

    if (catchAll !== null) {
        const { name } = catchAll.groups ?? {};

        if (name === undefined) {
            return null;
        }

        paramNames.push(name);

        return "/(.+)";
    }

    let source = "";
    let lastIndex = 0;
    let matchedToken = false;

    for (const match of segment.matchAll(DYNAMIC_TOKEN)) {
        const [token] = match;
        const { name } = match.groups ?? {};
        const { index } = match;

        if (token === undefined || name === undefined) {
            continue;
        }

        matchedToken = true;
        source += escapeRegExp(segment.slice(lastIndex, index));
        source += "([^/]+)";
        paramNames.push(name);
        lastIndex = index + token.length;
    }

    source += escapeRegExp(segment.slice(lastIndex));

    return matchedToken || source.length > 0 ? `/${source}` : "";
};

export const compileRouteTemplate = (template: string) => {
    const paramNames: string[] = [];
    const segments = splitRouteTemplate(template);
    let source = "^";

    for (const segment of segments) {
        const segmentSource = compileSegment(segment, paramNames);

        if (segmentSource !== null) {
            source += segmentSource;
        }
    }

    source += "$";

    const compiled: CompiledRouteTemplate = {
        regex: new RegExp(source, "u"),
        paramNames,
    };

    return compiled;
};

export const matchRouteTemplate = (
    compiled: CompiledRouteTemplate,
    pathname: string
) => {
    const result = compiled.regex.exec(pathname);

    if (result === null) {
        return null;
    }

    const params: Record<string, string> = {};

    for (const [index, name] of compiled.paramNames.entries()) {
        params[name] = result[index + 1] ?? "";
    }

    return params;
};

const readParam = (params: RouteTemplateParams | undefined, name: string) =>
    params?.[name] ?? "";

export const renderRouteTemplate = (
    template: string,
    params: RouteTemplateParams | undefined
) => {
    const rendered = template
        .replaceAll(RENDER_OPTIONAL_CATCH_ALL, (_match, name: string) => {
            const value = readParam(params, name);

            return value.length === 0 ? "" : `/${value}`;
        })
        .replaceAll(RENDER_CATCH_ALL, (_match, name: string) => {
            const value = readParam(params, name);

            return `/${value}`;
        })
        .replaceAll(RENDER_DYNAMIC_TOKEN, (match, name: string) => {
            const value = params?.[name];

            return value ?? match;
        });

    const normalizedPath =
        rendered.length === 0 ? "/" : new URL(rendered, RENDER_ORIGIN).pathname;

    return normalizedPath.length === 0 ? "/" : normalizedPath;
};
