import { orpc } from "$lib/api/orpc";

/** The cluster's image list: shared, so the panel can start it before Compose opens. */
export function clusterImageSizes(clusterId: string, projectId: string) {
    return orpc.resources.getImageSizes.queryOptions({
        input: { clusterId, projectId },
        enabled: clusterId.length > 0,
        retry: false,
        // Listing every machine's images takes seconds, like `uc images`.
        staleTime: 5 * 60_000,
    });
}
