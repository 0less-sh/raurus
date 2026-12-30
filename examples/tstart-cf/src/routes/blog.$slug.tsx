import {
    RaurusEditableImage,
    RaurusEditableLink,
    RaurusEditableText,
} from "@raurus/tstart-react";
import { Link, createFileRoute } from "@tanstack/react-router";

import * as m from "@/paraglide/messages.js";

const articleImage =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 400'%3E%3Crect width='1200' height='400' fill='%230ea5e9'/%3E%3C/svg%3E";

const BlogArticlePage = () => {
    const { slug } = Route.useParams();

    return (
        <>
            <p className="text-sm font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {m.blog_badge()}
            </p>
            <RaurusEditableText
                as="h1"
                className="text-4xl font-semibold tracking-tight"
                id="tanstack-cf-blog-title"
            >
                {m.blog_heading({ slug })}
            </RaurusEditableText>
            <RaurusEditableText
                as="p"
                className="text-lg text-zinc-600 dark:text-zinc-300"
                id="tanstack-cf-blog-intro"
            >
                {m.blog_intro()}
            </RaurusEditableText>
            <RaurusEditableImage
                alt="Dynamic article cover"
                className="h-40 w-full rounded-xl object-cover"
                id="tanstack-cf-blog-image"
                src={articleImage}
            />
            <section className="flex flex-col gap-2">
                <RaurusEditableText
                    as="h2"
                    className="text-xl font-semibold tracking-tight"
                    id="tanstack-cf-blog-other-title"
                >
                    {m.blog_otherArticles()}
                </RaurusEditableText>
                <div className="flex flex-wrap gap-3">
                    <Link
                        className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                        params={{ slug: "hello-world" }}
                        to="/blog/$slug"
                    >
                        {m.blog_openHello()}
                    </Link>
                    <Link
                        className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                        params={{ slug: "second-post" }}
                        to="/blog/$slug"
                    >
                        {m.blog_openSecond()}
                    </Link>
                </div>
            </section>
            <RaurusEditableLink
                className="text-sm font-medium text-blue-600 underline dark:text-blue-400"
                href={`/blog/${slug}`}
                id="tanstack-cf-blog-link"
            >
                {m.blog_otherArticles()}
            </RaurusEditableLink>
        </>
    );
};

export const Route = createFileRoute("/blog/$slug")({
    component: BlogArticlePage,
});
