import { createGetUrl } from "fumadocs-core/source";

const getImageUrl = createGetUrl("/og/docs");

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
    const segments = [...page.slugs, "image.webp"];

    return { segments, url: getImageUrl(segments, page.locale) };
}
