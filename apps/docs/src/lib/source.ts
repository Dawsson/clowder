import { getCollection } from "astro:content";
import * as icons from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import type * as PageTree from "fumadocs-core/page-tree";
import { type LoaderPlugin, llms, loader } from "fumadocs-core/source";
import { toFumadocsSource } from "@fumadocs/astro/source";
import { createElement } from "react";
import { BucketIcon } from "@/components/bucket-icon";
import { openapi } from "./openapi";
import { docsRoute } from "./shared";

type IconName = Extract<keyof typeof icons, `${string}Icon`>;

// Like Scalar, every operation on one page you scroll through.
const apiPageUrl = `${docsRoute}/api/endpoints`;

const apiSource = await openapi.staticSource({
    baseDir: "api",
    per: "file",
    name: () => "endpoints",
});

// The colors fumadocs-openapi gives each method.
const methodColors = new Map([
    ["get", "text-green-600 dark:text-green-400"],
    ["post", "text-blue-600 dark:text-blue-400"],
    ["put", "text-yellow-600 dark:text-yellow-400"],
    ["patch", "text-orange-600 dark:text-orange-400"],
    ["delete", "text-red-600 dark:text-red-400"],
]);

/**
 * Lists every operation of the API page in the sidebar under its tag, linking to its heading,
 * where the page tree would only list the page.
 */
function apiOperations(): LoaderPlugin {
    const page = apiSource.files.find((file) => file.type === "page");

    if (!page) throw new Error("The OpenAPI source has no page");

    const { bundled } = page.data.getSchema();
    const groups = new Map<string, PageTree.Item[]>();

    for (const { path, method } of page.data.getOpenAPIPageProps().operations ?? []) {
        const operation = bundled.paths?.[path]?.[method];
        const heading = page.data.toc.find((item) => item.title === operation?.summary);

        if (!operation?.summary || !heading)
            throw new Error(`${method} ${path} has no summary to link its heading`);

        const tag = operation.tags?.[0] ?? "Other";
        const label = method.toUpperCase();

        groups.set(tag, [
            ...(groups.get(tag) ?? []),
            {
                type: "page",
                name: createElement(
                    "span",
                    { className: "flex flex-1 items-center gap-2" },
                    operation.summary,
                    createElement(
                        "span",
                        {
                            className: `ms-auto font-mono text-xs ${methodColors.get(method) ?? "text-fd-muted-foreground"}`,
                        },
                        label,
                    ),
                ),
                url: `${apiPageUrl}${heading.url}`,
            },
        ]);
    }

    const operations = [...groups].flatMap(([tag, items]): PageTree.Node[] => [
        { type: "separator", name: tag },
        ...items,
    ]);

    return {
        name: "clowder:api-operations",
        transformPageTree: {
            folder(node) {
                const children = node.children.flatMap((child) =>
                    child.type === "page" && child.url === apiPageUrl ? operations : [child],
                );

                return { ...node, children };
            },
        },
    };
}

export const source = loader(
    {
        docs: toFumadocsSource(await getCollection("docs"), await getCollection("meta")),
        openapi: apiSource,
    },
    {
        baseUrl: docsRoute,
        plugins: [openapi.loaderPlugin(), apiOperations()],
        // `icon` in frontmatter or meta.json is a Phosphor name, e.g. `icon: Rocket`, or `Bucket`.
        icon(name) {
            if (!name) return;

            if (name === "Bucket") return createElement(BucketIcon);

            // SAFETY: a name Phosphor doesn't export reads as undefined and throws below.
            const icon: Icon | undefined = icons[`${name}Icon` as IconName];

            if (!icon) throw new Error(`Unknown Phosphor icon "${name}"`);

            return createElement(icon, { weight: "bold" });
        },
    },
);

export const docsLlms = llms(source, {
    renderPage: async (page) => {
        if (page.type === "docs")
            return `# ${page.data.title} (${page.url})

${await page.data.getText("processed")}`;

        // Operations in the generated spec are self-contained (no $refs), so each page is just its own.
        const { paths } = page.data.getSchema().bundled;

        const operations = page.data
            .getOpenAPIPageProps()
            .operations?.map(({ path, method }) => paths?.[path]?.[method]);

        return `# ${page.data.title} (${page.url})

\`\`\`json
${JSON.stringify(operations, null, 2)}
\`\`\``;
    },
});
