import { getCollection } from "astro:content";
import * as icons from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import type * as PageTree from "fumadocs-core/page-tree";
import { type LoaderPlugin, llms, loader } from "fumadocs-core/source";
import { toFumadocsSource } from "@fumadocs/astro/source";
import { createElement } from "react";
import { BucketIcon } from "@/components/bucket-icon";
import spec from "../../openapi-v1.json";
import { apiReferenceRoute, docsRoute } from "./shared";

type IconName = Extract<keyof typeof icons, `${string}Icon`>;

// The colors fumadocs-openapi gave each method.
const methodColors = new Map([
    ["get", "text-green-600 dark:text-green-400"],
    ["post", "text-blue-600 dark:text-blue-400"],
    ["put", "text-yellow-600 dark:text-yellow-400"],
    ["patch", "text-orange-600 dark:text-orange-400"],
    ["delete", "text-red-600 dark:text-red-400"],
]);

/**
 * Adds the API reference to the page tree as a sidebar tab next to the guide, listing every operation
 * under its tag like Scalar's own sidebar. Each links to the anchor Scalar gives it, e.g.
 * `#tag/s3-connections/GET/s3-connections`.
 */
function apiReference(): LoaderPlugin {
    const groups = new Map<string, PageTree.Item[]>();

    for (const [path, item] of Object.entries(spec.paths)) {
        for (const [method, operation] of Object.entries(item)) {
            const [tag = "Other"] = operation.tags;
            const tagSlug = tag.toLowerCase().replaceAll(" ", "-");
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
                    url: `${apiReferenceRoute}#tag/${tagSlug}/${label}${path}`,
                },
            ]);
        }
    }

    const folder: PageTree.Folder = {
        type: "folder",
        name: "API reference",
        root: true,
        icon: createElement(icons.BracketsCurlyIcon, { weight: "bold" }),
        children: [
            // Plain, so /docs/api itself is in the tree and opens this tab.
            { type: "page", name: "Introduction", url: apiReferenceRoute },
            ...[...groups].flatMap(([tag, items]): PageTree.Node[] => [
                { type: "separator", name: tag },
                ...items,
            ]),
        ],
    };

    return {
        name: "clowder:api-reference",
        transformPageTree: {
            root: (node) => ({ ...node, children: [...node.children, folder] }),
        },
    };
}

export const source = loader(
    {
        docs: toFumadocsSource(await getCollection("docs"), await getCollection("meta")),
    },
    {
        baseUrl: docsRoute,
        plugins: [apiReference()],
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
    renderPage: async (page) => `# ${page.data.title} (${page.url})

${await page.data.getText("processed")}`,
});
