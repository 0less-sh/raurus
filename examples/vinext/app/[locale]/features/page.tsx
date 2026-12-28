import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/vinext";
import { getTranslations } from "next-intl/server";

const featureImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%230d9488'/%3E%3C/svg%3E";

const FeaturesPage = async () => {
    const t = await getTranslations();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {t("features_eyebrow")}
            </p>
            <RaurusEditableText
                as="h1"
                className="text-4xl font-semibold tracking-tight"
                id="vinext-features-title"
            >
                {t("features_title")}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-lg text-zinc-600 dark:text-zinc-300"
                id="vinext-features-intro"
            >
                {t("features_intro")}
            </RaurusEditableText>
            <RaurusEditableImage
                alt={t("features_cover_alt")}
                className="h-40 w-full rounded-xl object-cover"
                id="vinext-features-image"
                src={featureImage}
            />
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-features-visual-title"
                >
                    {t("features_visual_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-features-visual-text"
                >
                    {t("features_visual_text")}
                </RaurusEditableText>
            </section>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-features-draft-title"
                >
                    {t("features_draft_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-features-draft-text"
                >
                    {t("features_draft_text")}
                </RaurusEditableText>
            </section>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-features-adapters-title"
                >
                    {t("features_adapters_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-features-adapters-text"
                >
                    {t("features_adapters_text")}
                </RaurusEditableText>
            </section>
            <RaurusEditableLink
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href="/guide"
                id="vinext-features-link"
            >
                {t("features_link")}
            </RaurusEditableLink>
        </>
    );
};

export default FeaturesPage;
