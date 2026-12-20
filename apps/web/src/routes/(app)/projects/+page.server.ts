import { orpc } from "$lib/api/orpc";
import { prefetchQueries } from "$lib/server/prefetch";

export const load = async ({ parent }) => {
    await parent();

    const dehydratedState = await prefetchQueries([
        (qc) => qc.prefetchQuery(orpc.projects.listProjectOverviews.queryOptions()),
    ]);

    return { dehydratedState };
};
