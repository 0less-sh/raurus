// oxlint-disable vitest/max-expects -- unit and integration tests assert related positive, negative, and edge outcomes together.
// oxlint-disable eslint/no-script-url -- validates rejection of unsafe URL schemes.
import type { Data } from "@raurus/core-ui";
import { describe, expect, it } from "vite-plus/test";

import {
    clonePlaceholderData,
    parsePlaceholderPayload,
    parseStoredPlaceholder,
    placeholderListsEqual,
    placeholderMapsEqual,
    samePlaceholderData,
    toPlaceholderMap,
    validatePlaceholderUrls,
} from "./data";

const text: Data = {
    placeholder_id: "hero",
    type: "text",
    content: "<strong>Hello</strong>",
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

describe("browser placeholder data", () => {
    describe(parsePlaceholderPayload, () => {
        it("parses valid text, image, and link placeholders", () => {
            expect(parsePlaceholderPayload(text)).toStrictEqual(text);
            expect(
                parsePlaceholderPayload({
                    placeholder_id: "cover",
                    type: "image",
                    url: "/cover.png",
                })
            ).toStrictEqual({ ...image, alt: "" });
            expect(parsePlaceholderPayload(link)).toStrictEqual(link);
            expect(
                parsePlaceholderPayload({
                    placeholder_id: "cover",
                    type: "image",
                    url: "/cover.png",
                    alt: null,
                })
            ).toStrictEqual({ ...image, alt: "" });
            expect(
                parsePlaceholderPayload({
                    placeholder_id: "cover",
                    type: "image",
                    url: "/cover.png",
                    alt: 1,
                })
            ).toBeNull();
        });

        it("rejects malformed payloads and invalid IDs", () => {
            for (const value of [
                null,
                undefined,
                "text",
                [],
                {},
                { placeholder_id: "", type: "text", content: "" },
                { placeholder_id: "a".repeat(256), type: "text", content: "" },
                { placeholder_id: "hero", type: "unknown", content: "" },
                { placeholder_id: "hero", type: "text", content: 1 },
                { placeholder_id: "cover", type: "image", url: 1 },
                {
                    placeholder_id: "cover",
                    type: "image",
                    url: "/a.png",
                    alt: 1,
                },
                { placeholder_id: "action", type: "link", link: "/a" },
                { placeholder_id: "action", type: "link", text: "A" },
            ]) {
                expect(parsePlaceholderPayload(value)).toBeNull();
            }
        });

        it("accepts the maximum placeholder ID length", () => {
            const id = "a".repeat(255);

            expect(
                parsePlaceholderPayload({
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

    describe(validatePlaceholderUrls, () => {
        it("allows safe image and link URLs", () => {
            for (const url of [
                "",
                "/relative.png",
                "relative.png",
                "https://cdn.example/a.png",
                "http://cdn.example/a.png",
                "data:image/png;base64,AAAA",
                "DATA:IMAGE/SVG+XML;charset=utf-8,%3Csvg/%3E",
            ]) {
                expect(validatePlaceholderUrls({ ...image, url })).toBeNull();
            }

            for (const href of [
                "",
                "/docs",
                "relative/path",
                "https://example.com",
                "http://example.com",
                "mailto:hello@example.com",
                "tel:+123456",
                "MAILTO:hello@example.com",
            ]) {
                expect(
                    validatePlaceholderUrls({ ...link, link: href })
                ).toBeNull();
            }
        });

        it("rejects unsafe image URLs and temporary blob URLs", () => {
            for (const url of [
                "javascript:alert(1)",
                "data:text/html,<script>alert(1)</script>",
                "file:///tmp/image.png",
                "ftp://example.com/image.png",
            ]) {
                expect(validatePlaceholderUrls({ ...image, url })).toContain(
                    "is not supported"
                );
            }

            expect(
                validatePlaceholderUrls({
                    ...image,
                    url: "blob:http://localhost/1",
                })
            ).toBe(
                "Image URL uses a temporary blob: URL. Use the Provider's resolveImage to import browser assets."
            );
        });

        it("allows valid browser asset references only when opted in", () => {
            const valid = { ...image, url: "browser-asset:asset-1" };
            const invalid = { ...image, url: "browser-asset:-bad" };

            expect(validatePlaceholderUrls(valid)).toContain(
                "is not supported"
            );
            expect(
                validatePlaceholderUrls(valid, { allowBrowserAsset: true })
            ).toBeNull();
            expect(
                validatePlaceholderUrls(invalid, { allowBrowserAsset: true })
            ).toBe("Image URL uses an invalid browser asset reference.");
            expect(
                validatePlaceholderUrls(valid, { allowBrowserAsset: false })
            ).toContain("is not supported");
        });

        it("rejects unsafe link schemes and ignores text content", () => {
            for (const href of [
                "javascript:alert(1)",
                "data:text/html,<b>x</b>",
                "vbscript:msgbox(1)",
                "file:///etc/passwd",
            ]) {
                expect(
                    validatePlaceholderUrls({ ...link, link: href })
                ).toContain("is not supported");
            }

            expect(
                validatePlaceholderUrls({
                    ...text,
                    content: "javascript:alert(1)",
                })
            ).toBeNull();
        });
    });

    describe(parseStoredPlaceholder, () => {
        it("returns data for valid payloads and stored browser assets", () => {
            expect(parseStoredPlaceholder(text)).toStrictEqual({ data: text });
            expect(
                parseStoredPlaceholder({
                    ...image,
                    url: "browser-asset:asset-1",
                })
            ).toStrictEqual({
                data: { ...image, url: "browser-asset:asset-1" },
            });
        });

        it("returns errors for invalid payloads and unsafe stored URLs", () => {
            expect(parseStoredPlaceholder(null)).toStrictEqual({
                error: "A stored Placeholder is not valid.",
            });
            expect(
                parseStoredPlaceholder({
                    ...image,
                    url: "blob:http://localhost/1",
                })
            ).toStrictEqual({
                error: "Image URL uses a temporary blob: URL. Use the Provider's resolveImage to import browser assets.",
            });
            expect(
                parseStoredPlaceholder({
                    ...image,
                    url: "browser-asset:bad id",
                })
            ).toStrictEqual({
                error: "Image URL uses an invalid browser asset reference.",
            });
            expect(
                parseStoredPlaceholder({ ...link, link: "javascript:alert(1)" })
            ).toStrictEqual({
                error: 'Link URL scheme "javascript" is not supported. Use a relative URL, http(s), mailto, or tel.',
            });
        });
    });

    describe("equality and cloning helpers", () => {
        it("compares placeholders by type and fields", () => {
            expect(samePlaceholderData(undefined, text)).toBeFalsy();
            expect(samePlaceholderData(text, { ...text })).toBeTruthy();
            expect(
                samePlaceholderData(text, { ...text, placeholder_id: "other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(text, { ...text, content: "Other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(image, { ...image, alt: "Other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(image, { ...image, url: "/other.png" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(link, { ...link, text: "Other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(link, { ...link, link: "/other" })
            ).toBeFalsy();
            expect(
                samePlaceholderData(image, {
                    placeholder_id: "cover",
                    type: "text",
                    content: "Cross type",
                })
            ).toBeFalsy();
        });

        it("compares maps and lists regardless of order and duplicate lookup", () => {
            const map = toPlaceholderMap([text, image, link]);

            const reordered = new Map<string, Data>([
                ["action", { ...link }],
                ["cover", { ...image }],
                ["hero", { ...text }],
            ]);

            expect(placeholderMapsEqual(map, reordered)).toBeTruthy();
            expect(
                placeholderMapsEqual(map, new Map([...reordered].slice(0, 2)))
            ).toBeFalsy();
            expect(
                placeholderMapsEqual(
                    new Map([["hero", text]]),
                    new Map([["hero", { ...text, content: "Other" }]])
                )
            ).toBeFalsy();
            expect(
                placeholderMapsEqual(new Map(), new Map([["hero", text]]))
            ).toBeFalsy();

            expect(
                placeholderListsEqual(
                    [text, image, link],
                    [{ ...link }, { ...text }, { ...image }]
                )
            ).toBeTruthy();
            expect(placeholderListsEqual([text], [text, image])).toBeFalsy();
            expect(placeholderListsEqual([], [])).toBeTruthy();
            expect(
                placeholderListsEqual([text], [{ ...text, content: "Other" }])
            ).toBeFalsy();
            expect(placeholderListsEqual([text, text], [text])).toBeFalsy();
        });

        it("clones each placeholder type without sharing object references", () => {
            for (const data of [text, image, link]) {
                const clone = clonePlaceholderData(data);

                expect(clone).toStrictEqual(data);
                expect(clone).not.toBe(data);
            }

            const duplicatedMap = toPlaceholderMap([
                text,
                { ...text, content: "Second" },
            ]);

            expect(duplicatedMap.get("hero")).toStrictEqual({
                ...text,
                content: "Second",
            });
            expect(duplicatedMap.size).toBe(1);
        });
    });
});
