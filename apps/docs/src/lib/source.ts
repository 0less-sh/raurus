import { toFumadocsSource } from "@fumadocs/astro/source";
import { getCollection } from "astro:content";
import { llms, loader } from "fumadocs-core/source";

import { docsRoute, withBasePath } from "./shared";

export const source = loader(
    toFumadocsSource(await getCollection("docs"), await getCollection("meta")),
    {
        baseUrl: docsRoute,
        plugins: [],
    }
);

const rewriteProcessedMarkdown = (markdown: string) =>
    markdown
        .replaceAll(/^(#{1,6} .*?) \[#[^\]]+\]$/gmu, "$1")
        .replaceAll(/\]\((\/[^)\s]*)\)/gu, (match, url: string) => {
            const rewritten = withBasePath(url);

            return rewritten === url ? match : `](${rewritten})`;
        });

export const docsLlms = llms(source, {
    renderPage: async (page) =>
        `# ${page.data.title} (${withBasePath(page.url)})

${rewriteProcessedMarkdown(await page.data.getText("processed"))}`,
    renderUrl: (item) => withBasePath(item.url),
});
