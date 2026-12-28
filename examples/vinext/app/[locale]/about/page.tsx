import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/vinext";
import { getTranslations } from "next-intl/server";

const aboutImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%23d97706'/%3E%3C/svg%3E";

const AboutPage = async () => {
    const t = await getTranslations();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {t("about_eyebrow")}
            </p>
            <RaurusEditableText
                as="h1"
                className="text-4xl font-semibold tracking-tight"
                id="vinext-about-title"
            >
                {t("about_title")}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-lg text-zinc-600 dark:text-zinc-300"
                id="vinext-about-intro"
            >
                {t("about_intro")}
            </RaurusEditableText>
            <RaurusEditableImage
                alt={t("about_cover_alt")}
                className="h-40 w-full rounded-xl object-cover"
                id="vinext-about-image"
                src={aboutImage}
            />
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="vinext-about-body-one"
            >
                {t("about_body_one")}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-base text-zinc-600 dark:text-zinc-300"
                id="vinext-about-body-two"
            >
                {t("about_body_two")}
            </RaurusEditableText>
            <RaurusEditableLink
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href="https://raurus.dev"
                id="vinext-about-link"
            >
                {t("about_link")}
            </RaurusEditableLink>
        </>
    );
};

export default AboutPage;
