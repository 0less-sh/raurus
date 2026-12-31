import { PLACEHOLDER_TYPE_ENUM } from "./constants";
import type { Data } from "./types";

export interface PlaceholderRender {
    /** Inner HTML for a text Placeholder; undefined leaves authored content. */
    html?: string;
    /** Plain text for a link Placeholder; undefined leaves authored content. */
    text?: string;
    /** Attributes for the target; null removes the attribute. */
    attributes?: Readonly<Record<string, string | null>>;
}

/**
 * Resolves stored Placeholder data into framework-agnostic render
 * instructions for a target tag. DOM binding and framework SSR adapters share
 * this so initial markup never flashes authored defaults.
 */
export const resolvePlaceholderRender: (
    data: Data,
    tagName: string
) => PlaceholderRender = (data, tagName) => {
    const tag = tagName.toLowerCase();

    if (data.type === PLACEHOLDER_TYPE_ENUM.TEXT) {
        return tag === "img" ? {} : { html: data.content };
    }

    if (data.type === PLACEHOLDER_TYPE_ENUM.IMAGE) {
        return tag === "img"
            ? {
                  attributes: {
                      alt: data.alt,
                      src: data.url.length === 0 ? null : data.url,
                  },
              }
            : {};
    }

    const rendered: PlaceholderRender = {};

    if (tag === "a") {
        rendered.attributes = { href: data.link };
    }

    if (tag !== "img") {
        rendered.text = data.text;
    }

    return rendered;
};

export const readPlaceholderData: (el: HTMLElement, id: string) => Data = (
    el,
    id
) => {
    if (el.tagName === "IMG") {
        return {
            placeholder_id: id,
            type: PLACEHOLDER_TYPE_ENUM.IMAGE,
            url: el.getAttribute("src") ?? "",
            alt: el.getAttribute("alt") ?? "",
        };
    }

    if (el.tagName === "A") {
        return {
            placeholder_id: id,
            type: PLACEHOLDER_TYPE_ENUM.LINK,
            link: el.getAttribute("href") ?? "",
            text: el.textContent ?? "",
        };
    }

    return {
        placeholder_id: id,
        type: PLACEHOLDER_TYPE_ENUM.TEXT,
        content: el.innerHTML,
    };
};

export const applyPlaceholderAttributes = <T extends Record<string, unknown>>(
    base: T,
    rendered: PlaceholderRender | undefined
) => {
    if (rendered?.attributes === undefined) {
        return { ...base };
    }

    const { attributes } = rendered;
    const next = { ...base };

    for (const name of Object.keys(next)) {
        if (attributes[name] === null) {
            Reflect.deleteProperty(next, name);
        }
    }

    for (const [name, value] of Object.entries(attributes)) {
        if (value !== null) {
            Reflect.set(next, name, value);
        }
    }

    return next;
};

export const applyPlaceholderData = (el: HTMLElement, data: Data) => {
    const rendered = resolvePlaceholderRender(data, el.tagName);

    if (rendered.html !== undefined && el.innerHTML !== rendered.html) {
        el.innerHTML = rendered.html;
    }

    if (
        rendered.text !== undefined &&
        (el.textContent ?? "") !== rendered.text
    ) {
        el.textContent = rendered.text;
    }

    for (const [name, value] of Object.entries(rendered.attributes ?? {})) {
        if (value === null) {
            if (el.hasAttribute(name)) {
                el.removeAttribute(name);
            }
        } else if (el.getAttribute(name) !== value) {
            el.setAttribute(name, value);
        }
    }
};

export {
    clonePlaceholderData,
    parsePlaceholderData,
    placeholderListsEqual,
    placeholderMapsEqual,
    samePlaceholderData,
    toPlaceholderMap,
} from "./shared";

export {
    isSafePlaceholderUrl,
    PLACEHOLDER_ALLOWED_LINK_SCHEMES,
    PLACEHOLDER_ID_MAX_LENGTH,
    PLACEHOLDER_IMAGE_DATA_URL_PATTERN,
    PLACEHOLDER_URL_SCHEME_PATTERN,
    readPlaceholderUrlScheme,
} from "./shared";
