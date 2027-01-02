// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
// oxlint-disable eslint/no-script-url -- validates rejection of unsafe URL schemes.
import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
    applyPlaceholderData,
    readPlaceholderData,
    resolvePlaceholderRender,
    samePlaceholderData,
} from "./data";
import {
    isSafePlaceholderUrl,
    parsePlaceholderData,
    placeholderListsEqual,
    placeholderMapsEqual,
    toPlaceholderMap,
} from "./shared";
import type { Data } from "./types";

const text: (content: string) => Data = (content) => ({
    placeholder_id: "hero",
    type: "text",
    content,
});

const image: (url: string, alt: string) => Data = (url, alt) => ({
    placeholder_id: "cover",
    type: "image",
    url,
    alt,
});

const link: (href: string, label: string) => Data = (href, label) => ({
    placeholder_id: "action",
    type: "link",
    link: href,
    text: label,
});

describe("placeholder data helpers", () => {
    beforeEach(() => {
        document.body.innerHTML = "";
    });

    describe(resolvePlaceholderRender, () => {
        it("renders text placeholders as HTML for text targets only", () => {
            expect(
                resolvePlaceholderRender(text("<em>Hello</em>"), "H1")
            ).toStrictEqual({
                html: "<em>Hello</em>",
            });
            expect(
                resolvePlaceholderRender(text("Hello"), "img")
            ).toStrictEqual({});
        });

        it("renders image placeholders as img attributes and removes empty src", () => {
            expect(
                resolvePlaceholderRender(
                    image("https://cdn.example/cover.png", "Cover"),
                    "img"
                )
            ).toStrictEqual({
                attributes: {
                    alt: "Cover",
                    src: "https://cdn.example/cover.png",
                },
            });
            expect(
                resolvePlaceholderRender(image("", "Empty"), "IMG")
            ).toStrictEqual({
                attributes: { alt: "Empty", src: null },
            });
            expect(
                resolvePlaceholderRender(image("/cover.png", "Cover"), "div")
            ).toStrictEqual({});
        });

        it("renders link placeholders with href only on anchors and text elsewhere", () => {
            expect(
                resolvePlaceholderRender(
                    link("https://example.com", "Docs"),
                    "a"
                )
            ).toStrictEqual({
                attributes: { href: "https://example.com" },
                text: "Docs",
            });
            expect(
                resolvePlaceholderRender(
                    link("https://example.com", "Docs"),
                    "span"
                )
            ).toStrictEqual({ text: "Docs" });
            expect(
                resolvePlaceholderRender(
                    link("https://example.com", "Docs"),
                    "img"
                )
            ).toStrictEqual({});
        });
    });

    describe(readPlaceholderData, () => {
        it("reads image src and alt defaults", () => {
            const withAttrs = document.createElement("img");
            withAttrs.setAttribute("src", "/cover.png");
            withAttrs.setAttribute("alt", "Cover");

            expect(readPlaceholderData(withAttrs, "cover")).toStrictEqual({
                placeholder_id: "cover",
                type: "image",
                url: "/cover.png",
                alt: "Cover",
            });

            expect(
                readPlaceholderData(document.createElement("img"), "empty")
            ).toStrictEqual({
                placeholder_id: "empty",
                type: "image",
                url: "",
                alt: "",
            });
        });

        it("reads link href and text, defaulting missing values", () => {
            const anchor = document.createElement("a");
            anchor.setAttribute("href", "/docs");
            anchor.textContent = "Docs";

            expect(readPlaceholderData(anchor, "action")).toStrictEqual({
                placeholder_id: "action",
                type: "link",
                link: "/docs",
                text: "Docs",
            });

            expect(
                readPlaceholderData(document.createElement("a"), "empty")
            ).toStrictEqual({
                placeholder_id: "empty",
                type: "link",
                link: "",
                text: "",
            });
        });

        it("reads text placeholders from inner HTML", () => {
            const element = document.createElement("div");
            element.innerHTML = "<strong>Bold</strong> text";

            expect(readPlaceholderData(element, "hero")).toStrictEqual({
                placeholder_id: "hero",
                type: "text",
                content: "<strong>Bold</strong> text",
            });
        });
    });

    describe(applyPlaceholderData, () => {
        it("applies text HTML and skips incompatible target types", () => {
            const heading = document.createElement("h1");
            heading.textContent = "Authored";
            applyPlaceholderData(heading, text("Updated"));

            expect(heading.innerHTML).toBe("Updated");

            const img = document.createElement("img");
            img.setAttribute("src", "/keep.png");
            applyPlaceholderData(img, text("Ignored"));

            expect(img.getAttribute("src")).toBe("/keep.png");
        });

        it("updates image attributes and removes an empty src", () => {
            const img = document.createElement("img");
            img.dataset["keep"] = "true";
            applyPlaceholderData(img, image("/one.png", "One"));

            expect({
                src: img.getAttribute("src"),
                alt: img.getAttribute("alt"),
                keep: img.dataset["keep"],
            }).toStrictEqual({ src: "/one.png", alt: "One", keep: "true" });

            applyPlaceholderData(img, image("", "No source"));

            expect({
                src: img.getAttribute("src"),
                alt: img.getAttribute("alt"),
            }).toStrictEqual({ src: null, alt: "No source" });
        });

        it("updates link href and text without touching other attributes", () => {
            const anchor = document.createElement("a");
            anchor.className = "button";
            applyPlaceholderData(anchor, link("/guide", "Read guide"));

            expect({
                href: anchor.getAttribute("href"),
                text: anchor.textContent,
                className: anchor.className,
            }).toStrictEqual({
                href: "/guide",
                text: "Read guide",
                className: "button",
            });
        });
    });

    describe(samePlaceholderData, () => {
        it("returns true for structurally equal placeholders", () => {
            expect(
                samePlaceholderData(text("<b>Hi</b>"), text("<b>Hi</b>"))
            ).toBeTruthy();
            expect(
                samePlaceholderData(image("/a.png", "A"), image("/a.png", "A"))
            ).toBeTruthy();
            expect(
                samePlaceholderData(link("/a", "A"), link("/a", "A"))
            ).toBeTruthy();
        });

        it("returns false for missing, mismatched, or cross-type placeholders", () => {
            expect(samePlaceholderData(undefined, text("Hi"))).toBeFalsy();
            expect(
                samePlaceholderData(
                    { ...text("Hi"), placeholder_id: "other" },
                    text("Hi")
                )
            ).toBeFalsy();
            expect(samePlaceholderData(text("Hi"), text("Bye"))).toBeFalsy();
            expect(
                samePlaceholderData(image("/a.png", "A"), image("/a.png", "B"))
            ).toBeFalsy();
            expect(
                samePlaceholderData(image("/a.png", "A"), image("/b.png", "A"))
            ).toBeFalsy();
            expect(
                samePlaceholderData(link("/a", "A"), link("/b", "A"))
            ).toBeFalsy();
            expect(
                samePlaceholderData(link("/a", "A"), link("/a", "B"))
            ).toBeFalsy();
            expect(
                samePlaceholderData(text("Hi"), {
                    placeholder_id: "hero",
                    type: "link",
                    link: "",
                    text: "Hi",
                })
            ).toBeFalsy();
        });
    });

    describe("shared placeholder validation and equality", () => {
        it("parses shapes, rejects unsafe URLs, and compares maps/lists", () => {
            expect(
                parsePlaceholderData({
                    placeholder_id: "hero",
                    type: "text",
                    content: "Hello",
                })
            ).toStrictEqual(text("Hello"));
            expect(
                parsePlaceholderData({
                    placeholder_id: "cover",
                    type: "image",
                    url: "/cover.png",
                })
            ).toStrictEqual(image("/cover.png", ""));
            expect(parsePlaceholderData(null)).toBeNull();
            expect(
                parsePlaceholderData({
                    placeholder_id: "",
                    type: "text",
                    content: "Empty id",
                })
            ).toBeNull();

            expect(
                isSafePlaceholderUrl("image", "javascript:alert(1)")
            ).toBeFalsy();
            expect(
                isSafePlaceholderUrl("image", "data:image/png;base64,AAAA")
            ).toBeTruthy();
            expect(
                isSafePlaceholderUrl("link", "https://example.com")
            ).toBeTruthy();
            expect(
                isSafePlaceholderUrl("link", "javascript:alert(1)")
            ).toBeFalsy();

            const map = toPlaceholderMap([text("Hello"), link("/a", "A")]);

            expect(
                placeholderMapsEqual(
                    map,
                    new Map([
                        ["action", link("/a", "A")],
                        ["hero", text("Hello")],
                    ])
                )
            ).toBeTruthy();
            expect(
                placeholderListsEqual(
                    [text("Hello"), link("/a", "A")],
                    [link("/a", "A"), text("Hello")]
                )
            ).toBeTruthy();
            expect(
                placeholderListsEqual([text("Hello")], [text("Other")])
            ).toBeFalsy();
        });
    });
});
