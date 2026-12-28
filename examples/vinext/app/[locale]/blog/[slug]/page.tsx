import { BlogArticle } from "./blog-article";

const BlogArticlePage = async ({
    params,
}: {
    params: Promise<{ locale: string; slug: string }>;
}) => {
    const { slug } = await params;

    return <BlogArticle slug={slug} />;
};

export default BlogArticlePage;
