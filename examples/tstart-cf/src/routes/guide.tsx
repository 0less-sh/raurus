import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages.js";

const guideImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%237c3aed'/%3E%3C/svg%3E";

const GuidePage = () => (
    <>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            {m.guide_eyebrow()}
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-guide-title"
        >
            {m.guide_title()}
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-guide-intro"
        >
            {m.guide_intro()}
        </RaurusEditableText>
        <RaurusEditableImage
            alt={m.guide_cover_alt()}
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-guide-image"
            src={guideImage}
        />
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-guide-step-one-title"
            >
                {m.guide_step_one_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-guide-step-one-text"
            >
                {m.guide_step_one_text()}
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-guide-step-two-title"
            >
                {m.guide_step_two_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-guide-step-two-text"
            >
                {m.guide_step_two_text()}
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-guide-step-three-title"
            >
                {m.guide_step_three_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-guide-step-three-text"
            >
                {m.guide_step_three_text()}
            </RaurusEditableText>
        </section>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="/features"
            id="tanstack-cf-guide-link"
        >
            {m.guide_link()}
        </RaurusEditableLink>
    </>
);

export const Route = createFileRoute("/guide")({
    component: GuidePage,
});
