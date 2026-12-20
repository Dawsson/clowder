import { getRequestEvent } from "$app/server";
import { createMcpServer } from "@clowder/api/mcp";
import type { RequestHandler } from "@sveltejs/kit";

import { logRpcError } from "$lib/server/rpc-errors";
import { createContext } from "../../context";

const serveMcp = createMcpServer(__APP_VERSION__, (error) =>
    logRpcError(getRequestEvent().locals.log, error),
);

// Answers 401 unless the request carries a valid API key in x-api-key or Authorization: Bearer.
const handle: RequestHandler = async (event) => serveMcp(event.request, await createContext(event));

export const GET = handle;

export const POST = handle;

export const DELETE = handle;
