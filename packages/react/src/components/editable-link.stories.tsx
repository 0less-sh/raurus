import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { RaurusEditableLink } from "../index";

const meta = {
    title: "Raurus/EditableLink",
    component: RaurusEditableLink,
    tags: ["ai-generated"],
    args: {
        children: "Learn more",
        className: "text-blue-600 underline",
        href: "https://raurus.dev",
        id: "story-editable-link",
    },
} satisfies Meta<typeof RaurusEditableLink>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Link: Story = {
    play: async ({ canvas }) => {
        const link = canvas.getByRole("link", { name: /learn more/iu });
        await expect(link).toBeVisible();
    },
};
