import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/vinext";
import { getTranslations } from "next-intl/server";

const guideImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%237c3aed'/%3E%3C/svg%3E";

const GuidePage = async () => {
    const t = await getTranslations();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {t("guide_eyebrow")}
            </p>
            <RaurusEditableText
                as="h1"
                className="text-4xl font-semibold tracking-tight"
                id="vinext-guide-title"
            >
                {t("guide_title")}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-lg text-zinc-600 dark:text-zinc-300"
                id="vinext-guide-intro"
            >
                {t("guide_intro")}
            </RaurusEditableText>
            <RaurusEditableImage
                alt={t("guide_cover_alt")}
                className="h-40 w-full rounded-xl object-cover"
                id="vinext-guide-image"
                src={guideImage}
            />
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-guide-step-one-title"
                >
                    {t("guide_step_one_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-guide-step-one-text"
                >
                    {t("guide_step_one_text")}
                </RaurusEditableText>
            </section>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-guide-step-two-title"
                >
                    {t("guide_step_two_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-guide-step-two-text"
                >
                    {t("guide_step_two_text")}
                </RaurusEditableText>
            </section>
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-guide-step-three-title"
                >
                    {t("guide_step_three_title")}
                </RaurusEditableText>
                <RaurusEditableText
                    as="p"
                    className="text-base text-zinc-600 dark:text-zinc-300"
                    id="vinext-guide-step-three-text"
                >
                    {t("guide_step_three_text")}
                </RaurusEditableText>
            </section>
            <RaurusEditableLink
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href="/features"
                id="vinext-guide-link"
            >
                {t("guide_link")}
            </RaurusEditableLink>
        </>
    );
};

export default GuidePage;
