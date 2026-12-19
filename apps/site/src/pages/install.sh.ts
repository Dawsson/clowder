import type { APIRoute } from "astro";
import installScript from "../../../../scripts/install.sh?raw";

export const prerender = true;

/** Serves the repository's install script at /install.sh. */
export const GET: APIRoute = () =>
    new Response(installScript, {
        headers: {
            "content-type": "text/plain; charset=utf-8",
        },
    });
