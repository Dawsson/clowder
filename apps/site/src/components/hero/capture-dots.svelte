<script lang="ts">
    import { useStore } from "@xyflow/svelte";
    import { SNAP_GRID } from "$lib/components/canvas/graph";

    // Capture builds only: the canvas's dot grid as CSS, because a recording can't hold a <canvas>'s pixels.

    const store = $derived(useStore());

    const gap = $derived(SNAP_GRID * store.viewport.zoom);

    // A dot sits in the middle of its tile, like the canvas draws it.
    const offset = $derived(gap / 2 - 1);
</script>

<div class="svelte-flow__background svelte-flow__container">
    <div
        class="size-full bg-[radial-gradient(circle_at_1px_1px,currentColor_0.7px,transparent_1px)] opacity-14"
        style:background-size="{gap}px {gap}px"
        style:background-position="{store.viewport.x + offset}px {store
            .viewport.y + offset}px"
    ></div>
</div>
