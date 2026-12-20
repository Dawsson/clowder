// Resolve the web package's dependency because these tests live outside that package.
import {
    QueryClient,
    setQueryClientContext,
} from "../../apps/web/node_modules/@tanstack/svelte-query";
import type { AppRouterClient } from "../../packages/api/src/routers/index";
import { setContext, type Component } from "svelte";
import { render } from "svelte/server";
import { expect, it } from "vite-plus/test";
import RecentDeployments from "../../apps/web/src/lib/components/home/recent-deployments.svelte";
import { setHeaderActions } from "../../apps/web/src/lib/components/sidebar/header-actions";
import { orpc } from "../../apps/web/src/lib/api/orpc";
import { groupByDay, placeholderDeployment } from "../../apps/web/src/lib/deployments/list";
import DeploymentsPage from "../../apps/web/src/routes/(app)/deployments/+page.svelte";

type ListInput = Parameters<AppRouterClient["cluster"]["listAllDeployments"]>[0];

function renderList<Props extends Record<string, () => void>>(
    List: Component<Props>,
    props: Props,
    input: ListInput,
    search: string,
) {
    const cache = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });

    const items = Array.from({ length: input?.limit ?? 0 }, (_, index) => ({
        ...placeholderDeployment,
        id: `deployment-${index}`,
        status: "failed",
        error: `Unable to pull image ${index}`,
        resourceName: `Service ${index}`,
        projectName: "Storefront",
    }));

    cache.setQueryData(orpc.cluster.listAllDeployments.queryKey({ input }), { items, total: 80 });

    function ListWithContext(...args: Parameters<typeof List>) {
        setQueryClientContext(cache);
        setHeaderActions({});
        setContext(Symbol.for("nuqs-svelte-adapter"), {
            useAdapter: () => ({ searchParams: () => new URLSearchParams(search) }),
        });

        return List(...args);
    }

    try {
        return render(ListWithContext, { props }).body;
    } finally {
        cache.clear();
    }
}

it("shows the latest deployments on the home page whatever the URL filters", () => {
    const body = renderList(
        RecentDeployments,
        { onchange: () => {} },
        { limit: 5 },
        "page=3&status=failed",
    );

    expect(body.match(/href="\/deployments\/deployment-/g)).toHaveLength(5);
    expect(body).toContain("Storefront");
    expect(body).not.toContain('data-slot="pagination"');
});

it("filters and pages the deployments page from the URL, and says why one failed", () => {
    const project = "a0000000-0000-4000-8000-000000000001";

    const body = renderList(
        DeploymentsPage,
        {},
        { projectId: project, status: "failed", limit: 25, offset: 50 },
        `project=${project}&status=failed&page=3`,
    );

    expect(body.match(/href="\/deployments\/deployment-/g)).toHaveLength(25);
    expect(body).toContain("Today");
    expect(body).toContain("Unable to pull image 0");
    expect(body).toContain('data-slot="pagination"');
});

it("groups deployments by local day, newest first", () => {
    const at = (day: number, hour: number) => ({ createdAt: new Date(2026, 2, day, hour) });
    const now = new Date(2026, 2, 10, 1).getTime();
    const days = groupByDay([at(10, 0), at(9, 23), at(9, 1), at(1, 12)], now);

    expect(days.map((day) => day.items.length)).toEqual([1, 2, 1]);
    expect(days.slice(0, 2).map((day) => day.name)).toEqual(["Today", "Yesterday"]);
    expect(groupByDay([], now)).toEqual([]);
});
