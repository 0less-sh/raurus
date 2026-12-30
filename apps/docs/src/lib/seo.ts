import {
    appName,
    githubUrl,
    pageUrl,
    siteDescription,
    siteOrigin,
} from "./shared";

export interface Breadcrumb {
    name: string;
    url: string;
}

export const websiteId = `${pageUrl("/")}#website`;
export const organizationId = `${pageUrl("/")}#organization`;
export const softwareId = `${pageUrl("/")}#software`;

export function homeJsonLd() {
    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Organization",
                "@id": organizationId,
                name: "0less-sh",
                url: "https://github.com/0less-sh",
                sameAs: [githubUrl],
            },
            {
                "@type": "WebSite",
                "@id": websiteId,
                name: `${appName} Docs`,
                alternateName: appName,
                description: siteDescription,
                url: siteOrigin,
                inLanguage: "en",
                publisher: { "@id": organizationId },
            },
            {
                "@type": "SoftwareSourceCode",
                "@id": softwareId,
                name: appName,
                description:
                    "Framework-agnostic visual editing library with on-page editing, Drafts, Published pages, and Browser editing without a server.",
                codeRepository: githubUrl,
                programmingLanguage: "TypeScript",
                license: "https://opensource.org/licenses/MIT",
                url: siteOrigin,
                author: { "@id": organizationId },
            },
        ],
    };
}

export function docsJsonLd(input: {
    title: string;
    description: string;
    url: string;
    image: string;
    breadcrumbs?: Breadcrumb[];
}) {
    const breadcrumbs = input.breadcrumbs ?? [];

    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "TechArticle",
                headline: input.title,
                description: input.description,
                url: input.url,
                mainEntityOfPage: input.url,
                image: input.image,
                inLanguage: "en",
                isPartOf: { "@id": websiteId },
                author: { "@id": organizationId },
                publisher: { "@id": organizationId },
            },
            ...(breadcrumbs.length > 0
                ? [
                      {
                          "@type": "BreadcrumbList",
                          itemListElement: breadcrumbs.map((item, index) => ({
                              "@type": "ListItem",
                              position: index + 1,
                              name: item.name,
                              item: item.url,
                          })),
                      },
                  ]
                : []),
        ],
    };
}
