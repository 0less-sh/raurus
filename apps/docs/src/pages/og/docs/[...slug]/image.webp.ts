import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { generateOGImage } from "fumadocs-ui/og/takumi";

import { appName } from "@/lib/shared";
import { source } from "@/lib/source";

export const prerender = true;

export const getStaticPaths = (() =>
    source.getPages().map((page) => ({
        params: { slug: decodeURI(page.slugs.join("/")) || undefined },
        props: { page },
    }))) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
    props: { page },
}) =>
    generateOGImage({
        title: page.data.title,
        description: page.data.description,
        site: appName,
        primaryColor: "rgba(139, 92, 246, 0.42)",
        primaryTextColor: "rgb(196, 181, 253)",
        format: "webp",
    });
