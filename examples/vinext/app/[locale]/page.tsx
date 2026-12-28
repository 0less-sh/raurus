import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/vinext";
import { getTranslations } from "next-intl/server";

const coverImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%233b82f6'/%3E%3C/svg%3E";

const HomePage = async () => {
    const t = await getTranslations();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {t("home_eyebrow")}
            </p>
            <RaurusEditableText
                as="h1"
                className="text-4xl font-semibold tracking-tight"
                id="vinext-hero-title"
            >
                {t("home_title")}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-lg text-zinc-600 dark:text-zinc-300"
                id="vinext-hero-subtitle"
            >
                {t("home_subtitle")}
            </RaurusEditableText>
            <RaurusEditableImage
                alt={t("home_cover_alt")}
                className="h-40 w-full rounded-xl object-cover"
                id="vinext-hero-image"
                src={coverImage}
            />
            <RaurusEditableLink
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href="https://raurus.dev"
                id="vinext-hero-link"
            >
                {t("home_link")}
            </RaurusEditableLink>
        </>
    );
};

export default HomePage;
