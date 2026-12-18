import type { authClient as appAuthClient } from "../../../../../web/src/lib/api/auth-client";

// SAFETY: the sidebar's sign-out and organization switch call this only on click, which the inert hero never gets.
export const authClient = {} as typeof appAuthClient;
