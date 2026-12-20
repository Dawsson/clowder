import { orpc } from "$lib/api/orpc";
import { prefetchQueries } from "$lib/server/prefetch";

export const load = async ({ parent }) => {
    await parent();

    const dehydratedState = await prefetchQueries([
        (qc) => qc.prefetchQuery(orpc.projects.listProjectOverviews.queryOptions()),
        (qc) =>
            qc.prefetchQuery(
                orpc.cluster.listClusters.queryOptions({
                    input: { limit: 100, includeDiagnostics: false },
                }),
            ),
    ]);

    return { dehydratedState };
};
