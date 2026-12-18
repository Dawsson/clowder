/**
 * The client address Better Auth rate-limits by. The web server sets it on every request from
 * the connection (or its configured proxy header), replacing anything the client sent.
 */
export const CLIENT_IP_HEADER = "x-clowder-client-ip";
