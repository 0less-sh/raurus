import type { EditableProps } from "@raurus/core";
import type { Attrs } from "vue";

export type EditablePropsMap = Attrs;

export interface EditableSlotProps extends EditableProps {
    id?: string;
}
