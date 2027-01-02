import type {
    RaurusContextValue,
    RaurusPlaceholderRegistry,
} from "@raurus/core";
import type { InjectionKey } from "vue";

export type {
    RaurusContextValue,
    RaurusPlaceholderRegistry,
} from "@raurus/core";

export const RaurusContextKey: InjectionKey<RaurusContextValue> =
    Symbol("RaurusContext");

export const RaurusPlaceholderRegistryKey: InjectionKey<RaurusPlaceholderRegistry> =
    Symbol("RaurusPlaceholderRegistry");
