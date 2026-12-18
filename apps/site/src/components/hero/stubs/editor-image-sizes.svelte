<script lang="ts" module>
    import { orpc } from "$lib/api/orpc";

    // The panel prefetches this; the CodeMirror decorations the real component draws are left out.
    export function clusterImageSizes(
        clusterId: string,
        projectId: string,
    ) {
        return orpc.resources.getImageSizes.queryOptions({
            input: { clusterId, projectId },
            enabled: clusterId.length > 0,
            retry: false,
        });
    }
</script>
