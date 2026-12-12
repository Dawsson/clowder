import { createOpenAPI } from "fumadocs-openapi/server";

// openapi.json is generated from the oRPC router by tests/api/openapi-spec.test.ts, openapi-v1.json from
// the /api/v1 router by tests/api/public-api.test.ts. content/docs/api{,-v1}/meta.json order their sidebars.
export const openapi = createOpenAPI({
    input: { clowder: "./openapi.json", v1: "./openapi-v1.json" },
    // Each page fetches the spec once from /api/openapi/<id> (api-page.tsx) instead of embedding it.
    includeDocument: false,
});
