import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect } from "storybook/test";

import { RaurusEditableImage } from "../../index";

const meta = {
    title: "Raurus/EditableImage",
    component: RaurusEditableImage,
    tags: ["ai-generated"],
    render: (args) => ({
        components: { RaurusEditableImage },
        setup() {
            return { args };
        },
        template: `<RaurusEditableImage v-bind="args" />`,
    }),
    args: {
        alt: "Cover",
        id: "story-image",
        src: "https://cdn.example/cover.png",
    },
} satisfies Meta<typeof RaurusEditableImage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
    play: async ({ canvas }) => {
        const image = canvas.getByRole("img", { name: /cover/iu });
        await expect(image).toBeVisible();
    },
};
