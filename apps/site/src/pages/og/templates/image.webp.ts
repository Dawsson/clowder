import type { APIRoute } from "astro";
import { ogImage } from "@/components/og-image";

export const prerender = true;

export const GET: APIRoute = () =>
    ogImage({
        title: "One-click self-hosted templates.",
        description:
            "PostgreSQL, Redis, ClickHouse, Forgejo, Jellyfin, Grafana and more on your own servers.",
    });
