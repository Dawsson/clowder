/**
 * The address behind a WebSocket, which SvelteKit's `getClientAddress` doesn't cover. Reads the
 * same proxy header as adapter-node, counting trusted proxies from the right of X-Forwarded-For,
 * since anything left of them is whatever the client sent.
 */
export function socketClientAddress(
    headers: Headers,
    remoteAddress: string | undefined,
    { header, depth }: { header: string | undefined; depth: number },
) {
    if (!header) return remoteAddress;

    const value = headers.get(header);

    if (header.toLowerCase() !== "x-forwarded-for") return value ?? undefined;

    return value?.split(",").at(-depth)?.trim();
}
