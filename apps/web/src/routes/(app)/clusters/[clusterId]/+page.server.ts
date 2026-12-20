import { orpc } from "$lib/api/orpc";
import { prefetchQueries } from "$lib/server/prefetch";

export const load = async ({ parent, params }) => {
    await parent();

    const clusterId = params.clusterId;

    const dehydratedState = await prefetchQueries([
        (qc) => qc.prefetchQuery(orpc.cluster.getCluster.queryOptions({ input: { clusterId } })),
    ]);

    return { dehydratedState };
};
