import { orpc } from "$lib/api/orpc";
import { prefetchQueries } from "$lib/server/prefetch";

export const load = async ({ parent, params, url }) => {
    await parent();

    const projectId = params.projectId;
    const environmentId = url.searchParams.get("env") ?? undefined;

    const dehydratedState = await prefetchQueries([
        (qc) => qc.prefetchQuery(orpc.projects.getProject.queryOptions({ input: { projectId } })),
        (qc) =>
            qc.prefetchQuery(
                orpc.resources.listResources.queryOptions({
                    input: { projectId, environmentId },
                }),
            ),
        (qc) =>
            qc.prefetchQuery(
                orpc.resources.getProjectGraph.queryOptions({
                    input: { projectId, environmentId },
                }),
            ),
        (qc) =>
            qc.prefetchQuery(
                orpc.resources.listGroups.queryOptions({
                    input: { projectId, environmentId },
                }),
            ),
    ]);

    return { dehydratedState };
};
