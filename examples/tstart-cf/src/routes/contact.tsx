import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages.js";

const contactImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%23e11d48'/%3E%3C/svg%3E";

const ContactPage = () => (
    <>
        <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            {m.contact_eyebrow()}
        </p>
        <RaurusEditableText
            as="h1"
            className="text-4xl font-semibold tracking-tight"
            id="tanstack-cf-contact-title"
        >
            {m.contact_title()}
        </RaurusEditableText>
        <RaurusEditableText
            as="p"
            className="text-lg text-zinc-600 dark:text-zinc-300"
            id="tanstack-cf-contact-intro"
        >
            {m.contact_intro()}
        </RaurusEditableText>
        <RaurusEditableImage
            alt={m.contact_cover_alt()}
            className="h-40 w-full rounded-xl object-cover"
            id="tanstack-cf-contact-image"
            src={contactImage}
        />
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-contact-email-title"
            >
                {m.contact_email_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-contact-email-text"
            >
                {m.contact_email_text()}
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-contact-community-title"
            >
                {m.contact_community_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-contact-community-text"
            >
                {m.contact_community_text()}
            </RaurusEditableText>
        </section>
        <section className="flex flex-col gap-2">
            <RaurusEditableText
                as="h2"
                className="text-xl font-semibold tracking-tight"
                id="tanstack-cf-contact-location-title"
            >
                {m.contact_location_title()}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-contact-location-text"
            >
                {m.contact_location_text()}
            </RaurusEditableText>
        </section>
        <RaurusEditableLink
            className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
            href="mailto:hello@raurus.dev"
            id="tanstack-cf-contact-link"
        >
            {m.contact_link()}
        </RaurusEditableLink>
    </>
);

export const Route = createFileRoute("/contact")({
    component: ContactPage,
});
