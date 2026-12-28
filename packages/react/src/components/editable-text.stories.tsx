import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { RaurusEditableText } from "../index";

const meta = {
    title: "Raurus/EditableText",
    component: RaurusEditableText,
    tags: ["ai-generated"],
    args: {
        as: "h1",
        children: "Welcome to Raurus",
        className: "text-red-500",
        id: "story-editable-text",
    },
} satisfies Meta<typeof RaurusEditableText>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Heading: Story = {
    play: async ({ canvas }) => {
        const heading = canvas.getByRole("heading", {
            name: /welcome to raurus/iu,
        });

        await expect(heading).toBeVisible();
    },
};

export const Paragraph: Story = {
    args: {
        as: "p",
        children:
            "A paragraph of editable text. Click to select, click again to edit.",
        id: "story-editable-text-p",
    },
};

export const InlineFormatting: Story = {
    args: {
        as: "p",
        children: (
            <>
                Plain <b>bold</b> and <u>underlined</u> text
            </>
        ),
        id: "story-editable-text-inline",
    },
};
