import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { RaurusEditableText, useRaurus } from "../index";

const EditorStatus = () => {
    const { editMode } = useRaurus();

    return <output data-testid="edit-mode">{editMode ? "ON" : "OFF"}</output>;
};

const meta = {
    title: "Raurus/Provider",
    component: EditorStatus,
    tags: ["ai-generated"],
    render: () => <EditorStatus />,
} satisfies Meta<typeof EditorStatus>;

export default meta;

type Story = StoryObj<typeof meta>;

export const DefaultEditModeOff: Story = {
    play: async ({ canvas }) => {
        await expect(canvas.getByTestId("edit-mode")).toHaveTextContent("OFF");
    },
};

export const DefaultEditModeOn: Story = {};

export const WithEditableContent: Story = {
    render: () => (
        <RaurusEditableText as="h1" id="provider-story-h1">
            Provider Wrapped Heading
        </RaurusEditableText>
    ),
    play: async ({ canvas }) => {
        const heading = canvas.getByText("Provider Wrapped Heading");
        await expect(heading).toBeVisible();
    },
};
