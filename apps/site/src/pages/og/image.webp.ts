import type { APIRoute } from "astro";
import { ogImage } from "@/components/og-image";

export const prerender = true;

/** The landing page's social preview. */
export const GET: APIRoute = () => ogImage({ title: "Deploy anything on servers you own." });
