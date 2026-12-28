import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages.js";

const featureImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%230d9488'/%3E%3C/svg%3E";

const FeaturesPage = () => (
    <>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            {m.features_eyebrow()}
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-features-title"
        >
            {m.features_title()}
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-features-intro"
        >
            {m.features_intro()}
        </RaurusEditableText>
        <RaurusEditableImage
            alt={m.features_cover_alt()}
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-features-image"
            src={featureImage}
        />
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-features-visual-title"
            >
                {m.features_visual_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-features-visual-text"
            >
                {m.features_visual_text()}
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-features-draft-title"
            >
                {m.features_draft_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-features-draft-text"
            >
                {m.features_draft_text()}
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-features-adapters-title"
            >
                {m.features_adapters_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-features-adapters-text"
            >
                {m.features_adapters_text()}
            </RaurusEditableText>
        </section>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="/guide"
            id="tanstack-cf-features-link"
        >
            {m.features_link()}
        </RaurusEditableLink>
    </>
);

export const Route = createFileRoute("/features")({
    component: FeaturesPage,
});
