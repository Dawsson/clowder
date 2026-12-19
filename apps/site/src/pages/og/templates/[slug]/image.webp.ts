import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { type OGImageProps, ogImage } from "@/components/og-image";
import { templates } from "@/lib/templates";

export const prerender = true;

export const getStaticPaths = (() =>
    templates.map((template) => ({
        params: { slug: template.slug },
        props: {
            title: `Self-host ${template.name}`,
            description: template.description,
        } satisfies OGImageProps,
    }))) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({ props }) =>
    ogImage(props);
