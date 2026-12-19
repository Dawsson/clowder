import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { type OGImageProps, ogImage } from "@/components/og-image";
import { comparisons } from "@/lib/comparisons";

export const prerender = true;

export const getStaticPaths = (() =>
    comparisons.map((comparison) => ({
        params: { slug: comparison.slug },
        props: {
            title: `Clowder vs ${comparison.name}`,
            description: comparison.headline,
        } satisfies OGImageProps,
    }))) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({ props }) =>
    ogImage(props);
