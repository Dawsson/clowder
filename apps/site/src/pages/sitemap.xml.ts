import type { APIRoute } from "astro";
import { comparisons } from "@/lib/comparisons";
import { canonicalUrl } from "@/lib/seo";
import { apiReferenceRoute, docsRoute } from "@/lib/shared";
import { source } from "@/lib/source";
import { templates } from "@/lib/templates";

export const prerender = true;

interface SitemapEntry {
    loc: string;
    priority: string;
    changefreq: string;
}

const escapeXml = (value: string) =>
    value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&apos;");

export const GET: APIRoute = () => {
    const lastmod = new Date().toISOString().slice(0, 10);
    const seen = new Set<string>();
    const entries: SitemapEntry[] = [];

    const add = (path: string, priority: string, changefreq: string) => {
        const loc = canonicalUrl(path);

        if (seen.has(loc)) return;

        seen.add(loc);
        entries.push({ loc, priority, changefreq });
    };

    add("/", "1.0", "weekly");
    add("/templates", "0.9", "weekly");
    add("/vs", "0.9", "monthly");
    add("/pricing", "0.9", "monthly");
    add(docsRoute, "0.9", "weekly");
    add(`${docsRoute}/quickstart`, "0.9", "weekly");
    add(apiReferenceRoute, "0.8", "weekly");

    for (const comparison of comparisons) add(`/vs/${comparison.slug}`, "0.9", "monthly");

    for (const template of templates) add(`/templates/${template.slug}`, "0.8", "weekly");

    for (const page of source.getPages()) {
        const depth = page.slugs.length;

        add(page.url, depth <= 1 ? "0.8" : "0.7", "weekly");
    }

    const body = entries
        .map(
            (entry) =>
                `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`,
        )
        .join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;

    return new Response(xml, {
        headers: {
            "content-type": "application/xml; charset=utf-8",
        },
    });
};
