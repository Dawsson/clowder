import type { APIRoute } from "astro";
import { ogImage } from "@/components/og-image";

export const prerender = true;

export const GET: APIRoute = () =>
    ogImage({
        title: "How Clowder compares.",
        description: "Clowder vs Railway, Coolify and Dokploy.",
    });
