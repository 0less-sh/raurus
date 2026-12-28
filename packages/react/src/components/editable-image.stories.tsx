import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { RaurusEditableImage } from "../index";

const coverImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%233b82f6'/%3E%3C/svg%3E";

const meta = {
    title: "Raurus/EditableImage",
    component: RaurusEditableImage,
    tags: ["ai-generated"],
    args: {
        alt: "Example cover",
        className: "h-40 w-full rounded-xl object-cover",
        id: "story-editable-image",
        src: coverImage,
    },
} satisfies Meta<typeof RaurusEditableImage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Image: Story = {
    play: async ({ canvas }) => {
        const image = canvas.getByRole("img", { name: /example cover/iu });
        await expect(image).toBeVisible();
    },
};
