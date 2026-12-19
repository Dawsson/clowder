import type { APIRoute } from "astro";
import { ogImage } from "@/components/og-image";

export const prerender = true;

/** The pricing page's social preview. */
export const GET: APIRoute = () =>
    ogImage({
        title: "All of Clowder, for nothing.",
        description:
            "Open-source self-hosted PaaS under Apache 2.0, with optional Enterprise support.",
    });
