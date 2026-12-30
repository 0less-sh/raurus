import type { APIRoute } from "astro";
import { generateOGImage } from "fumadocs-ui/og/takumi";

import { appName, siteDescription } from "@/lib/shared";

export const prerender = true;

export const GET: APIRoute = () =>
    generateOGImage({
        title: "Edit your pages right on the page.",
        description: siteDescription,
        site: appName,
        primaryColor: "rgba(139, 92, 246, 0.42)",
        primaryTextColor: "rgb(196, 181, 253)",
        format: "webp",
    });
