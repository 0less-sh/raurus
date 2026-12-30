import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages.js";

const aboutImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%23d97706'/%3E%3C/svg%3E";

const AboutPage = () => (
    <>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            {m.about_eyebrow()}
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-about-title"
        >
            {m.about_title()}
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-about-intro"
        >
            {m.about_intro()}
        </RaurusEditableText>
        <RaurusEditableImage
            alt={m.about_cover_alt()}
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-about-image"
            src={aboutImage}
        />
        <RaurusEditableText
            as="p"
            className="text-base text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-about-body-one"
        >
            {m.about_body_one()}
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-base text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-about-body-two"
        >
            {m.about_body_two()}
        </RaurusEditableText>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="https://raurus.dev"
            id="tanstack-cf-about-link"
        >
            {m.about_link()}
        </RaurusEditableLink>
    </>
);

export const Route = createFileRoute("/about")({
    component: AboutPage,
});
