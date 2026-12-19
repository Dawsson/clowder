import { readFileSync } from "node:fs";
import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { templates } from "@/lib/templates";

export const prerender = true;

export const getStaticPaths = (() =>
    templates.map((template) => ({
        params: { file: template.logoFile },
        props: {
            logoPath: template.logoPath,
            logoMime: template.logoMime,
        },
    }))) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({ props }) =>
    new Response(readFileSync(props.logoPath), {
        headers: {
            "content-type": props.logoMime,
        },
    });
