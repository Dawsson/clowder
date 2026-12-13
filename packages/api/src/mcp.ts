import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { McpRegistrar } from "@orpc/mcp";
import { onError } from "@orpc/server";

import type { Context } from "./context";
import { publicRouter } from "./public-api";

/**
 * The /api/v1 routes as MCP tools (`projects_list`, `resources_deploy`, ...), served over stateless
 * Streamable HTTP. Build it once; each request gets a fresh server bound to the API key that sent
 * it, and `context.apiKey` must already be verified, since every tool refuses without it.
 */
export function createMcpServer(version: string, logError: (error: Error) => void) {
    // Bucket credentials stay out of a model's context.
    const registrar = new McpRegistrar(publicRouter, {
        filter: (_, path) => path.join(".") !== "buckets.credentials",
        interceptors: [
            onError((error) => logError(error instanceof Error ? error : new Error(String(error)))),
        ],
    });

    return (request: Request, context: Context) =>
        createMcpHandler(
            async () => {
                const server = new McpServer({ name: "clowder", version });

                await registrar.register(server, { context });

                return server;
            },
            { onerror: logError },
        ).fetch(request);
}
