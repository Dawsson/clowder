<script lang="ts">
    import { Chart } from "@tanstack/charts/svelte";
    import type { ComponentProps } from "svelte";

    // Capture builds only (scripts/capture-hero.mjs): the dashboard's canvas chart drawn by the SVG
    // renderer, so the metrics snapshot is markup. Sized to its box like the canvas host.
    let {
        class: className,
        ...options
    }: ComponentProps<typeof Chart> = $props();

    let height = $state(0);
</script>

<div class={className} bind:clientHeight={height}>
    {#if height}
        <Chart {...options} {height} />
    {/if}
</div>
