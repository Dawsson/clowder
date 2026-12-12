import { getCollection } from "astro:content";
import * as icons from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import { llms, loader } from "fumadocs-core/source";
import { toFumadocsSource } from "@fumadocs/astro/source";
import { createElement } from "react";
import { BucketIcon } from "@/components/bucket-icon";
import { docsRoute } from "./shared";

type IconName = Extract<keyof typeof icons, `${string}Icon`>;

export const source = loader(
    {
        docs: toFumadocsSource(await getCollection("docs"), await getCollection("meta")),
    },
    {
        baseUrl: docsRoute,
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
