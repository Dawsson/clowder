import { type SerializedPageTree, useFumadocsLoader } from "fumadocs-core/source/client";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { DocsBody, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import type { TOCItemType } from "fumadocs-core/toc";
import type { OpenAPIPageProps } from "fumadocs-openapi/ui";
import { OpenAPIPage } from "@/components/api-page";
import { Provider, type ProviderProps } from "@/components/provider";
import type { RepoStats } from "@/lib/shared";
import { docsOptions, sidebarOptions } from "@/lib/layout.shared";

export interface OpenAPIDocsProps extends ProviderProps {
    tree: SerializedPageTree;
    title: string;
    page: OpenAPIPageProps;
    toc: TOCItemType[];
    repoStats: RepoStats | null;
}

/**
 * The React island of generated API reference pages.
 */
export function OpenAPIDocs({ tree, title, page, toc, repoStats, ...props }: OpenAPIDocsProps) {
    const data = useFumadocsLoader({ tree });

    return (
        <Provider {...props}>
            <DocsLayout {...docsOptions(repoStats)} sidebar={sidebarOptions} tree={data.tree}>
                <DocsPage toc={toc}>
                    <DocsTitle>{title}</DocsTitle>
                    <DocsBody>
                        <OpenAPIPage {...page} />
                    </DocsBody>
                </DocsPage>
            </DocsLayout>
        </Provider>
    );
}
