import { serveMcp } from "@clowder/api/mcp";
import type { RequestHandler } from "@sveltejs/kit";

import { logRpcError } from "$lib/server/rpc-errors";
import { createContext } from "../../context";

// API keys only, like /api/v1: a session cookie is ambient, so accepting one would invite CSRF.
const handle: RequestHandler = async (event) => {
    const context = await createContext(event);

    if (!context.apiKey)
        return Response.json(
            { code: "UNAUTHORIZED", message: "Send a valid API key in the x-api-key header." },
            { status: 401 },
        );

    return serveMcp(event.request, context, __APP_VERSION__, (error) =>
        logRpcError(event.locals.log, error),
    );
};

export const GET = handle;

export const POST = handle;

export const DELETE = handle;
