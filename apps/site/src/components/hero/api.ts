import type { AppRouterClient } from "@clowder/api/routers/index";
import { createORPCClient } from "@orpc/client";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { QueryCache, QueryClient } from "@tanstack/svelte-query";
import { answer } from "./backend";

// Stands in for the web app's `$lib/api/orpc` (see astro.config.mjs): the same client, query utils
// and QueryClient, over a link that answers from the hero's scripted project instead of a server.

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 15_000,
            gcTime: 5 * 60_000,
            refetchOnWindowFocus: false,
            retry: false,
        },
    },
    queryCache: new QueryCache({
        onError: (error) => console.warn(`Hero API: ${error.message}`),
    }),
});

export const client = createORPCClient<AppRouterClient>({
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- oRPC's ClientLink interface hands every call's input over untyped.
    call: (path: string[], input: unknown, options: { signal?: AbortSignal }) =>
        answer(path, input, options.signal),
});

export const orpc = createTanstackQueryUtils(client);
