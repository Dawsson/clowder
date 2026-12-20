import type { Context as ApiContext } from "@clowder/api/context";
import type { RequestEvent } from "@sveltejs/kit";

import { extractApiKey } from "$lib/server/api-key";
import { getAuth, getDb } from "./services";

export async function createContext(event: RequestEvent): Promise<ApiContext> {
    const db = getDb();
    const ipAddress = event.getClientAddress();
    const key = extractApiKey(event.request.headers);

    if (key) {
        const { valid, key: apiKey } = await getAuth().api.verifyApiKey({ body: { key } });

        return {
            db,
            ipAddress,
            session: null,
            apiKey:
                valid && apiKey
                    ? { id: apiKey.id, name: apiKey.name, organizationId: apiKey.referenceId }
                    : null,
        };
    }

    return {
        db,
        ipAddress,
        session: event.locals.session,
    };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
