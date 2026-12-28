// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
// oxlint-disable eslint/no-script-url -- validates rejection of unsafe URL schemes.
import { describe, expect, it } from "vite-plus/test";

import {
    ALLOWED_LINK_SCHEMES,
    PLACEHOLDER_TYPES,
    PLACEHOLDER_TYPE_ENUM,
    URL_SCHEME_PATTERN,
    cloneData,
    isSafePlaceholderUrl,
    parseData,
    placeholdersEqual,
    samePlaceholderData,
} from "./placeholders";
import type { Data } from "./placeholders";

const text: Data = {
    placeholder_id: "hero",
    type: "text",
    content: "<strong>Welcome</strong>",
};

const image: Data = {
    placeholder_id: "cover",
    type: "image",
    url: "/cover.png",
    alt: "Cover",
};

const link: Data = {
    placeholder_id: "action",
    type: "link",
    link: "https://example.com",
    text: "Read more",
};

describe("server placeholder helpers", () => {
    it("keeps placeholder types and link schemes consistent", () => {
        expect(PLACEHOLDER_TYPES).toStrictEqual(
            Object.values(PLACEHOLDER_TYPE_ENUM)
        );
        expect(new Set(PLACEHOLDER_TYPES).size).toBe(PLACEHOLDER_TYPES.length);
        expect(ALLOWED_LINK_SCHEMES).toStrictEqual(
            new Set(["http", "https", "mailto", "tel"])
        );
        expect(
            URL_SCHEME_PATTERN.exec("MAILTO:hello@example.com")?.groups?.[
                "scheme"
            ]
        ).toBe("MAILTO");
    });

    describe(isSafePlaceholderUrl, () => {
        it("allows safe image URLs", () => {
            for (const url of [
                "",
                "/image.png",
                "images/cover.png",
                "//cdn.example/image.png",
                "http://cdn.example/image.png",
                "https://cdn.example/image.png",
                "data:image/png;base64,AAAA",
                "DATA:IMAGE/SVG+XML;charset=utf-8,%3Csvg/%3E",
            ]) {
                expect(isSafePlaceholderUrl("image", url)).toBeTruthy();
            }
        });

        it("rejects unsafe image URLs", () => {
            for (const url of [
                "javascript:alert(1)",
                "data:text/html,<script>alert(1)</script>",
                "data:image/png",
                "blob:https://app.example/1",
                "file:///tmp/image.png",
                "ftp://example.com/image.png",
            ]) {
                expect(isSafePlaceholderUrl("image", url)).toBeFalsy();
            }
        });

        it("allows safe link URLs and rejects unsafe schemes", () => {
            for (const href of [
                "",
                "/guide",
                "docs/path",
                "https://example.com",
                "http://example.com",
                "mailto:hello@example.com",
                "tel:+123456",
                "MAILTO:hello@example.com",
            ]) {
                expect(isSafePlaceholderUrl("link", href)).toBeTruthy();
            }

            for (const href of [
                "javascript:alert(1)",
                "data:text/html,<b>x</b>",
                "data:image/png;base64,AAAA",
                "vbscript:msgbox(1)",
                "file:///etc/passwd",
                "ftp://example.com/file",
            ]) {
                expect(isSafePlaceholderUrl("link", href)).toBeFalsy();
            }
        });

        it("allows arbitrary text content regardless of URL-like values", () => {
            expect(
                isSafePlaceholderUrl("text", "javascript:alert(1)")
            ).toBeTruthy();
            expect(isSafePlaceholderUrl("text", "")).toBeTruthy();
        });
    });

    describe(parseData, () => {
        it("parses valid placeholders and defaults missing image alt text", () => {
            expect(parseData(text)).toStrictEqual(text);
            expect(parseData(image)).toStrictEqual(image);
            expect(parseData(link)).toStrictEqual(link);
            expect(
                parseData({
                    placeholder_id: "cover",
                    type: "image",
                    url: "/cover.png",
                })
            ).toStrictEqual({ ...image, alt: "" });
        });

        it("rejects malformed shapes, IDs, and unsafe URLs", () => {
            for (const value of [
                null,
                undefined,
                "text",
                [],
                {},
                { placeholder_id: "", type: "text", content: "Empty id" },
                {
                    placeholder_id: "a".repeat(256),
                    type: "text",
                    content: "Long id",
                },
                { placeholder_id: "hero", type: "unknown", content: "Unknown" },
                { placeholder_id: "hero", type: "text", content: 1 },
                { placeholder_id: "cover", type: "image", url: 1 },
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: "javascript:alert(1)",
                },
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: "/a.png",
                    alt: 1,
                },
                { placeholder_id: "action", type: "link", link: "/a" },
                { placeholder_id: "action", type: "link", text: "A" },
                {
                    placeholder_id: "action",
                    type: "link",
                    link: "javascript:alert(1)",
                    text: "A",
                },
            ]) {
                expect(parseData(value)).toBeNull();
            }
        });

        it("accepts the maximum ID length", () => {
            const id = "a".repeat(255);

            expect(
                parseData({
                    placeholder_id: id,
                    type: "text",
                    content: "Max",
                })
            ).toStrictEqual({
                placeholder_id: id,
                type: "text",
                content: "Max",
            });
        });
    });

    describe("cloning and equality", () => {
        it("clones each placeholder type without sharing references", () => {
            for (const data of [text, image, link]) {
                const clone = cloneData(data);

                expect(clone).toStrictEqual(data);
                expect(clone).not.toBe(data);
            }
        });

        it("compares placeholders by identity, type, and fields", () => {
            expect(samePlaceholderData(text, { ...text })).toBeTruthy();
            expect(samePlaceholderData(image, { ...image })).toBeTruthy();
            expect(samePlaceholderData(link, { ...link })).toBeTruthy();
            expect(
                samePlaceholderData(text, { ...text, placeholder_id: "other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(text, { ...text, content: "Other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(image, { ...image, url: "/other.png" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(image, { ...image, alt: "Other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(link, { ...link, link: "/other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(link, { ...link, text: "Other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(text, {
                    placeholder_id: "hero",
                    type: "link",
                    link: "/",
                    text: "Cross type",
                })
            ).toBeFalsy();
        });

        it("compares lists regardless of order and rejects missing or extra entries", () => {
            expect(
                placeholdersEqual(
                    [text, image, link],
                    [{ ...link }, { ...text }, { ...image }]
                )
            ).toBeTruthy();
            expect(placeholdersEqual([], [])).toBeTruthy();
            expect(placeholdersEqual([text], [text, image])).toBeFalsy();
            expect(placeholdersEqual([], [text])).toBeFalsy();
            expect(
                placeholdersEqual([text], [{ ...text, content: "Other" }])
            ).toBeFalsy();
            expect(
                placeholdersEqual(
                    [text, image],
                    [text, { ...image, placeholder_id: "hero" }]
                )
            ).toBeFalsy();
        });
    });
});
