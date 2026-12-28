import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/vinext";
import { getTranslations } from "next-intl/server";

const PricingPage = async () => {
    const t = await getTranslations();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {t("pricing_eyebrow")}
            </p>
            <RaurusEditableText
                as="h1"
                className="text-4xl font-semibold tracking-tight"
                id="vinext-pricing-title"
            >
                {t("pricing_title")}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-lg text-zinc-600 dark:text-zinc-300"
                id="vinext-pricing-intro"
            >
                {t("pricing_intro")}
            </RaurusEditableText>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-pricing-starter-title"
                >
                    {t("pricing_starter_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-pricing-starter-text"
                >
                    {t("pricing_starter_text")}
                </RaurusEditableText>
            </section>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-pricing-team-title"
                >
                    {t("pricing_team_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-pricing-team-text"
                >
                    {t("pricing_team_text")}
                </RaurusEditableText>
            </section>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-pricing-studio-title"
                >
                    {t("pricing_studio_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-pricing-studio-text"
                >
                    {t("pricing_studio_text")}
                </RaurusEditableText>
            </section>
            <RaurusEditableLink
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href="/contact"
                id="vinext-pricing-link"
            >
                {t("pricing_link")}
            </RaurusEditableLink>
        </>
    );
};

export default PricingPage;
