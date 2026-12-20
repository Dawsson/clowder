import { createQueryClient } from "$lib/api/orpc";
import { dehydrate, type DehydratedState, type QueryClient } from "@tanstack/svelte-query";

/**
 * Prefetches oRPC queries on the server into a per-request QueryClient and returns the
 * dehydrated cache for `+layout.svelte` to hydrate, avoiding a client-side WebSocket waterfall
 * on hard loads. Failures are swallowed so the page still renders and lets the client retry.
 */
export async function prefetchQueries(
    tasks: Array<(client: QueryClient) => Promise<void>>,
): Promise<DehydratedState> {
    const queryClient = createQueryClient();

    await Promise.allSettled(tasks.map((task) => task(queryClient)));

    return dehydrate(queryClient);
}
