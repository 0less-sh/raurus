import { RaurusEditableLink, RaurusEditableText } from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages.js";

const PricingPage = () => (
    <>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            {m.pricing_eyebrow()}
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-pricing-title"
        >
            {m.pricing_title()}
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-pricing-intro"
        >
            {m.pricing_intro()}
        </RaurusEditableText>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-pricing-starter-title"
            >
                {m.pricing_starter_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-pricing-starter-text"
            >
                {m.pricing_starter_text()}
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-pricing-team-title"
            >
                {m.pricing_team_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-pricing-team-text"
            >
                {m.pricing_team_text()}
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-pricing-studio-title"
            >
                {m.pricing_studio_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-pricing-studio-text"
            >
                {m.pricing_studio_text()}
            </RaurusEditableText>
        </section>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="/contact"
            id="tanstack-cf-pricing-link"
        >
            {m.pricing_link()}
        </RaurusEditableLink>
    </>
);

export const Route = createFileRoute("/pricing")({
    component: PricingPage,
});
