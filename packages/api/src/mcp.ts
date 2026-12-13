import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { McpRegistrar } from "@orpc/mcp";
import { onError } from "@orpc/server";

import type { Context } from "./context";
import { publicRouter } from "./public-api";

/**
 * Serves one stateless Streamable HTTP request at /mcp: the /api/v1 routes as tools
 * (`projects_list`, `resources_deploy`, ...), on a fresh server bound to the API key that sent it.
 * `context.apiKey` must already be verified; every tool refuses without it.
 */
export function serveMcp(
    request: Request,
    context: Context,
    version: string,
    logError: (error: Error) => void,
) {
    // Bucket credentials stay out of a model's context.
    const registrar = new McpRegistrar(publicRouter, {
        filter: (_, path) => path.join(".") !== "buckets.credentials",
        clientInterceptors: [
            onError((error) => logError(error instanceof Error ? error : new Error(String(error)))),
        ],
    });

    const handler = createMcpHandler(async () => {
        const server = new McpServer({ name: "clowder", version });

        await registrar.register(server, { context });

        return server;
    });

    return handler.fetch(request);
}
