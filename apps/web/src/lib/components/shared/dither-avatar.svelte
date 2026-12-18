<!-- The picture of an organization or person without one: two tones of a color picked by the name, so it's always the
     same for the same name. SVG rather than canvas, so it's in the server's HTML and the site's hero recording. -->
<script lang="ts">
    import { ditherPixels, noise } from "$lib/dither";
    import { cn } from "$lib/utils";

    let { name, class: className }: { name: string; class?: string } =
        $props();

    const size = 12;

    const seed = $derived(
        [...name].reduce(
            (sum, letter) =>
                (sum * 31 + letter.codePointAt(0)!) % 9973,
            7,
        ),
    );

    /** The squares of each tone as one path, by opacity. */
    const tones = $derived.by(() => {
        const pixels = ditherPixels(
            size,
            size,
            (x, y) =>
                0.5 +
                0.07 *
                    ((x - size / 2) * Math.cos(seed) +
                        (y - size / 2) * Math.sin(seed)) +
                0.5 * noise(x / 4 + seed, y / 4),
        );

        const paths = new Map<number, string>();

        for (let square = 0; square < size * size; square++) {
            const alpha = pixels[square * 4 + 3];

            if (alpha)
                paths.set(
                    alpha,
                    `${paths.get(alpha) ?? ""}M${square % size} ${Math.floor(square / size)}h1v1h-1z`,
                );
        }

        return [...paths];
    });
</script>

<svg
    viewBox="0 0 {size} {size}"
    class={cn("size-full", className)}
    style:background="oklch(0.3 0.06 {seed % 360})"
    fill="oklch(0.8 0.16 {seed % 360})"
    shape-rendering="crispEdges"
    aria-hidden="true"
>
    {#each tones as [alpha, path] (alpha)}
        <path d={path} fill-opacity={alpha / 255} />
    {/each}
</svg>
