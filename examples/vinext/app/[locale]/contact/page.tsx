import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/vinext";
import { getTranslations } from "next-intl/server";

const contactImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%23e11d48'/%3E%3C/svg%3E";

const ContactPage = async () => {
    const t = await getTranslations();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {t("contact_eyebrow")}
            </p>
            <RaurusEditableText
                as="h1"
                className="text-4xl font-semibold tracking-tight"
                id="vinext-contact-title"
            >
                {t("contact_title")}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-lg text-zinc-600 dark:text-zinc-300"
                id="vinext-contact-intro"
            >
                {t("contact_intro")}
            </RaurusEditableText>
            <RaurusEditableImage
                alt={t("contact_cover_alt")}
                className="h-40 w-full rounded-xl object-cover"
                id="vinext-contact-image"
                src={contactImage}
            />
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-contact-email-title"
                >
                    {t("contact_email_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-contact-email-text"
                >
                    {t("contact_email_text")}
                </RaurusEditableText>
            </section>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-contact-community-title"
                >
                    {t("contact_community_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-contact-community-text"
                >
                    {t("contact_community_text")}
                </RaurusEditableText>
            </section>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-contact-location-title"
                >
                    {t("contact_location_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-contact-location-text"
                >
                    {t("contact_location_text")}
                </RaurusEditableText>
            </section>
            <RaurusEditableLink
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href="mailto:hello@raurus.dev"
                id="vinext-contact-link"
            >
                {t("contact_link")}
            </RaurusEditableLink>
        </>
    );
};

export default ContactPage;
