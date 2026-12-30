"use client";

import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/vinext";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

const articleImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%230ea5e9'/%3E%3C/svg%3E";

export const BlogArticle = ({ slug }: { slug: string }) => {
    const t = useTranslations();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {t("blog_badge")}
            </p>
            <RaurusEditableText
                as="h1"
                className="text-4xl font-semibold tracking-tight"
                id="vinext-blog-title"
            >
                {t("blog_heading", { slug })}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-lg text-zinc-600 dark:text-zinc-300"
                id="vinext-blog-intro"
            >
                {t("blog_intro")}
            </RaurusEditableText>
            <RaurusEditableImage
                alt="Dynamic article cover"
                className="h-40 w-full rounded-xl object-cover"
                id="vinext-blog-image"
                src={articleImage}
            />
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="vinext-blog-other-title"
                >
                    {t("blog_otherArticles")}
                </RaurusEditableText>
                <div className="flex flex-wrap gap-3">
                    <Link
                        className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                        href="/blog/hello-world"
                    >
                        {t("blog_openHello")}
                    </Link>
                    <Link
                        className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                        href="/blog/second-post"
                    >
                        {t("blog_openSecond")}
                    </Link>
                </div>
            </section>
            <RaurusEditableLink
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href={`/blog/${slug}`}
                id="vinext-blog-link"
            >
                {t("blog_otherArticles")}
            </RaurusEditableLink>
        </>
    );
};
