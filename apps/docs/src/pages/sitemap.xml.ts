import type { APIRoute } from "astro";

import { pageUrl } from "@/lib/shared";
import { source } from "@/lib/source";

export const prerender = true;

export const GET: APIRoute = () => {
    const urls = new Set<string>([pageUrl("/")]);

    for (const page of source.getPages()) {
        urls.add(pageUrl(page.url));
    }

    const body = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...[...urls].map(
            (url) => `  <url>\n    <loc>${url}</loc>\n  </url>`
        ),
        "</urlset>",
        "",
    ].join("\n");

    return new Response(body, {
        headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
};
