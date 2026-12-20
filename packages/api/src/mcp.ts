import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { McpRegistrar } from "@orpc/mcp";
import { onError } from "@orpc/server";

import type { Context } from "./context";
import { publicRouter } from "./public-api";

/**
 * The /api/v1 routes as MCP tools (`projects_list`, `resources_deploy`, ...), served over stateless
 * Streamable HTTP. Build it once; each request gets a fresh server bound to the API key that sent
 * it. Requests whose context has no verified API key get a 401.
 */
export function createMcpServer(version: string, logError: (error: Error) => void) {
    // Bucket credentials stay out of a model's context.
    const registrar = new McpRegistrar(publicRouter, {
        filter: (_, path) => path.join(".") !== "buckets.credentials",
        interceptors: [
            onError((error) => logError(error instanceof Error ? error : new Error(String(error)))),
        ],
    });

    return async (request: Request, context: Context): Promise<Response> => {
        // API keys only, like /api/v1: a session cookie is ambient, so accepting one would invite CSRF.
        if (!context.apiKey)
            return Response.json(
                {
                    code: "UNAUTHORIZED",
                    message: "Send a valid API key in the x-api-key header or as a Bearer token.",
                },
                { status: 401 },
            );

        return createMcpHandler(
            async () => {
                const server = new McpServer({ name: "clowder", version });

                await registrar.register(server, { context });

                return server;
            },
            { onerror: logError },
        ).fetch(request);
    };
}
