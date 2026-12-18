<script lang="ts">
    import Dither from "$lib/components/shared/dither.svelte";
    import type { HTMLAttributes } from "svelte/elements";
    import { cn, type WithElementRef } from "$lib/utils";

    let {
        ref = $bindable(null),
        class: className,
        children,
        framed = false,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
        /** Stands in for a whole list: a dashed border over a faint dithered background. */
        framed?: boolean;
    } = $props();
</script>

<div
    bind:this={ref}
    class={cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center gap-6 text-balance px-6 py-12 text-center md:py-20",
        framed &&
            "relative isolate rounded-xl border border-dashed border-border",
        className,
    )}
    data-slot="empty"
    {...restProps}
>
    {#if framed}<Dither pattern="edges" />{/if}
    {@render children?.()}
</div>
