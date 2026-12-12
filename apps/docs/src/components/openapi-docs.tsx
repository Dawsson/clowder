import { usePathname } from "fumadocs-core/framework";
import type * as PageTree from "fumadocs-core/page-tree";
import { type SerializedPageTree, useFumadocsLoader } from "fumadocs-core/source/client";
import { AnchorProvider, type TOCItemType, useActiveAnchor } from "fumadocs-core/toc";
import { SidebarItem } from "fumadocs-ui/components/sidebar/base";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { DocsBody, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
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
 * A sidebar link that, when it points at an operation on this page, is active while that
 * operation is on screen, like Scalar's. Same classes as the docs layout's own links.
 */
function OperationItem({ item }: { item: PageTree.Item }) {
    const pathname = usePathname();
    const anchor = useActiveAnchor();
    const [url, hash] = item.url.split("#");

    return (
        <SidebarItem
            href={item.url}
            external={item.external}
            icon={item.icon}
            active={url === pathname.replace(/\/$/, "") && hash === anchor}
            className="relative flex flex-row items-center gap-2 rounded-lg p-2 text-start text-fd-muted-foreground wrap-anywhere transition-colors hover:bg-fd-accent/50 hover:text-fd-accent-foreground/80 hover:transition-none data-[active=true]:bg-fd-primary/10 data-[active=true]:text-fd-primary data-[active=true]:hover:transition-colors [&_svg]:size-4 [&_svg]:shrink-0"
        >
            {item.name}
        </SidebarItem>
    );
}

/**
 * The React island of the API reference: every operation on one page, the sidebar following along.
 */
export function OpenAPIDocs({ tree, title, page, toc, repoStats, ...props }: OpenAPIDocsProps) {
    const data = useFumadocsLoader({ tree });

    return (
        <Provider {...props}>
            <AnchorProvider toc={toc} single>
                <DocsLayout
                    {...docsOptions(repoStats)}
                    sidebar={{ ...sidebarOptions, components: { Item: OperationItem } }}
                    tree={data.tree}
                >
                    <DocsPage full>
                        <DocsTitle>{title}</DocsTitle>
                        <DocsBody>
                            <OpenAPIPage {...page} />
                        </DocsBody>
                    </DocsPage>
                </DocsLayout>
            </AnchorProvider>
        </Provider>
    );
}
