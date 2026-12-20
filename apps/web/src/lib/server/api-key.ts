/** Reads an API key from `x-api-key` or `Authorization: Bearer <key>`. */
export function extractApiKey(headers: Headers): string | null {
    const header = headers.get("x-api-key")?.trim();

    if (header) return header;

    const authorization = headers.get("authorization");

    if (!authorization) return null;

    const match = /^Bearer\s+(\S+)$/i.exec(authorization.trim());

    return match?.[1] ?? null;
}
