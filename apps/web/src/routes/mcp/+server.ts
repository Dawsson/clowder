import { getRequestEvent } from "$app/server";
import { createMcpServer } from "@clowder/api/mcp";
import type { RequestHandler } from "@sveltejs/kit";

import { logRpcError } from "$lib/server/rpc-errors";
import { createContext } from "../../context";

const serveMcp = createMcpServer(__APP_VERSION__, (error) =>
    logRpcError(getRequestEvent().locals.log, error),
);

// API keys only, like /api/v1: a session cookie is ambient, so accepting one would invite CSRF.
const handle: RequestHandler = async (event) => {
    const context = await createContext(event);

    if (!context.apiKey)
        return Response.json(
            { code: "UNAUTHORIZED", message: "Send a valid API key in the x-api-key header." },
            { status: 401 },
        );

    return serveMcp(event.request, context);
};

export const GET = handle;

export const POST = handle;

export const DELETE = handle;
