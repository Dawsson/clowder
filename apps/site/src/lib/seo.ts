import { appName, contactEmail, gitConfig } from "@/lib/shared";

export const siteOrigin = "https://clowder.run";

export const defaultDescription =
    "Deploy Docker Compose services, databases, S3 buckets and Kubernetes workloads on servers you own. Open-source, self-hosted PaaS built on Uncloud with zero vendor lock-in.";

const githubUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;

/** Normalizes trailing slashes so canonical URLs, og:url, and sitemap entries match. */
export function canonicalUrl(pathname: string, base: URL | string = siteOrigin): string {
    const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";

    return new URL(cleanPath, base).toString();
}

export function organizationSchema() {
    return {
        "@type": "Organization" as const,
        "@id": `${siteOrigin}/#organization`,
        name: appName,
        url: siteOrigin,
        logo: {
            "@type": "ImageObject" as const,
            url: `${siteOrigin}/apple-touch-icon.png`,
            width: 180,
            height: 180,
        },
        sameAs: [githubUrl],
        contactPoint: {
            "@type": "ContactPoint" as const,
            email: contactEmail,
            contactType: "customer support",
        },
    };
}

export function websiteSchema() {
    return {
        "@type": "WebSite" as const,
        "@id": `${siteOrigin}/#website`,
        name: appName,
        url: siteOrigin,
        description: defaultDescription,
        inLanguage: "en-US",
        publisher: { "@type": "Organization" as const, "@id": `${siteOrigin}/#organization` },
    };
}

export function softwareApplicationSchema() {
    return {
        "@type": "SoftwareApplication" as const,
        "@id": `${siteOrigin}/#software`,
        name: appName,
        applicationCategory: "DeveloperApplication",
        applicationSubCategory: "Platform as a Service (PaaS)",
        operatingSystem: "Linux",
        url: siteOrigin,
        downloadUrl: `${siteOrigin}/install.sh`,
        softwareHelp: `${siteOrigin}/docs`,
        license: "https://www.apache.org/licenses/LICENSE-2.0",
        isAccessibleForFree: true,
        description: defaultDescription,
        offers: {
            "@type": "Offer" as const,
            price: "0",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
        },
        featureList: [
            "Visual canvas for Docker Compose services, databases and S3 buckets",
            "Multi-machine Uncloud WireGuard mesh clusters and Kubernetes clusters",
            "Git-triggered Docker builds with zero external registry required",
            "Automatic HTTPS certificates via Caddy",
            "Live container logs, metrics and browser terminal",
            "Single sign-on (SSO), audit logs, API keys and notifications",
            "MCP server for AI coding agents and Alchemy IaC provider",
        ],
        publisher: { "@type": "Organization" as const, "@id": `${siteOrigin}/#organization` },
    };
}

export function howToInstallSchema(steps: readonly (readonly [string, string])[]) {
    return {
        "@type": "HowTo" as const,
        name: "How to install and deploy with Clowder",
        description: "Install self-hosted Clowder on a Linux server and deploy your first project.",
        totalTime: "PT5M",
        step: steps.map(([name, text], index) => ({
            "@type": "HowToStep" as const,
            position: index + 1,
            name,
            text,
        })),
    };
}

export function breadcrumbSchema(items: readonly { name: string; path: string }[]) {
    return {
        "@type": "BreadcrumbList" as const,
        itemListElement: items.map((item, index) => ({
            "@type": "ListItem" as const,
            position: index + 1,
            name: item.name,
            item: canonicalUrl(item.path),
        })),
    };
}

export function techArticleSchema(
    headline: string,
    description: string | undefined,
    url: string,
    imageUrl: string,
) {
    return {
        "@type": "TechArticle" as const,
        headline,
        description,
        url,
        mainEntityOfPage: url,
        image: imageUrl,
        inLanguage: "en-US",
        author: { "@type": "Organization" as const, "@id": `${siteOrigin}/#organization` },
        publisher: { "@type": "Organization" as const, "@id": `${siteOrigin}/#organization` },
        isPartOf: { "@type": "WebSite" as const, "@id": `${siteOrigin}/#website` },
    };
}

export function itemListSchema(
    name: string,
    items: readonly { name: string; path: string; description?: string }[],
) {
    return {
        "@type": "ItemList" as const,
        name,
        numberOfItems: items.length,
        itemListElement: items.map((item, index) => ({
            "@type": "ListItem" as const,
            position: index + 1,
            name: item.name,
            description: item.description,
            url: canonicalUrl(item.path),
        })),
    };
}

export function faqSchema(questions: readonly { question: string; answer: string }[]) {
    return {
        "@type": "FAQPage" as const,
        mainEntity: questions.map(({ question, answer }) => ({
            "@type": "Question" as const,
            name: question,
            acceptedAnswer: {
                "@type": "Answer" as const,
                text: answer,
            },
        })),
    };
}

export type JsonLdNode =
    | ReturnType<typeof organizationSchema>
    | ReturnType<typeof websiteSchema>
    | ReturnType<typeof softwareApplicationSchema>
    | ReturnType<typeof howToInstallSchema>
    | ReturnType<typeof breadcrumbSchema>
    | ReturnType<typeof techArticleSchema>
    | ReturnType<typeof itemListSchema>
    | ReturnType<typeof faqSchema>;

/** Formats JSON-LD safely for inline <script type="application/ld+json">. */
export function serializeJsonLd(nodes: JsonLdNode[]): string {
    return JSON.stringify({
        "@context": "https://schema.org",
        "@graph": nodes,
    }).replaceAll("<", "\\u003c");
}
