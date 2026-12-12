import { createOpenAPI } from "fumadocs-openapi/server";

// openapi-v1.json is the /api/v1 spec snapshot tests/api/public-api.test.ts checks.
// content/docs/api/meta.json orders its sidebar.
export const openapi = createOpenAPI({
    input: { v1: "./openapi-v1.json" },
    // Each page fetches the spec once from /api/openapi/<id> (api-page.tsx) instead of embedding it.
    includeDocument: false,
});
