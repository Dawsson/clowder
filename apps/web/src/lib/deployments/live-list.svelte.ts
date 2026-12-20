import { client, orpc, queryClient } from "$lib/api/orpc";
import { streamErrorToast, subscribeToStream } from "$lib/deployments/stream";
import { onMount } from "svelte";

/** Refetches the deployment lists on screen whenever one changes, and ticks `now` for their ages. */
export function useLiveDeployments(onchange?: () => void) {
    let now = $state(Date.now());

    onMount(() => {
        let stopped = false;
        const clock = setInterval(() => (now = Date.now()), 1000);
        const queryKey = orpc.cluster.listAllDeployments.key();
        const toast = streamErrorToast();

        const stop = subscribeToStream(
            (signal) => toast.connected(client.cluster.watchDeployments(undefined, { signal })),
            () => {
                toast.clear();
                onchange?.();

                // Cancel even the initial fetch: it may predate subscription readiness.
                void queryClient.cancelQueries({ queryKey }).then(() => {
                    if (!stopped) void queryClient.invalidateQueries({ queryKey });
                });
            },
            toast.show,
        );

        return () => {
            stopped = true;
            clearInterval(clock);
            stop();
            toast.clear();
        };
    });

    return {
        get now() {
            return now;
        },
    };
}
