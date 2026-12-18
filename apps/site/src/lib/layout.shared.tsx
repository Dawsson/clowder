import type { DocsLayoutProps } from "fumadocs-ui/layouts/docs";
import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { AccentSwitcher } from "@/components/accent-switcher";
import { GithubRepo } from "@/components/github-repo";
import type { RepoStats } from "./shared";
import { docsRoute } from "./shared";

/** The site's header has the logo, search and theme switch, so the docs leave them out. */
export function docsOptions(repoStats: RepoStats | null): BaseLayoutProps {
    return {
        nav: { title: "Docs", url: docsRoute },
        searchToggle: { enabled: false },
        themeSwitch: { enabled: false },
        links: [
            {
                type: "custom",
                children: <GithubRepo stats={repoStats} />,
            },
        ],
    };
}

export const sidebarOptions: DocsLayoutProps["sidebar"] = {
    footer: <AccentSwitcher />,
};
