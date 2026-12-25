export const EDITABLE_TEXT_TAG_ENUM = {
    BLOCKQUOTE: "blockquote",
    DIV: "div",
    H1: "h1",
    H2: "h2",
    H3: "h3",
    H4: "h4",
    H5: "h5",
    H6: "h6",
    P: "p",
    SPAN: "span",
} as const;

export type RaurusEditableTextTag =
    (typeof EDITABLE_TEXT_TAG_ENUM)[keyof typeof EDITABLE_TEXT_TAG_ENUM];

export const EDITABLE_TEXT_TAGS = [
    EDITABLE_TEXT_TAG_ENUM.BLOCKQUOTE,
    EDITABLE_TEXT_TAG_ENUM.DIV,
    EDITABLE_TEXT_TAG_ENUM.H1,
    EDITABLE_TEXT_TAG_ENUM.H2,
    EDITABLE_TEXT_TAG_ENUM.H3,
    EDITABLE_TEXT_TAG_ENUM.H4,
    EDITABLE_TEXT_TAG_ENUM.H5,
    EDITABLE_TEXT_TAG_ENUM.H6,
    EDITABLE_TEXT_TAG_ENUM.P,
    EDITABLE_TEXT_TAG_ENUM.SPAN,
] as const satisfies readonly RaurusEditableTextTag[];

export const DEFAULT_EDITABLE_TEXT_TAG = EDITABLE_TEXT_TAG_ENUM.P;
