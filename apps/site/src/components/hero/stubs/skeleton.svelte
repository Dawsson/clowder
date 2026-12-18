<script lang="ts">
    import type { Snippet } from "svelte";

    // Stands in for the app's skullet-backed Skeleton: the hero's API answers at once, so no
    // skeleton ever shows. Keeps the wrapper's fill layout and drops skullet from the bundle.
    // The same props as the app's Skeleton, so the components it stands in for type-check against it.
    let {
        loading = false,
        fill = false,
        class: className,
        children,
    }: {
        loading?: boolean;
        label?: string;
        count?: number;
        gap?: number;
        fill?: boolean;
        class?: string;
        skeleton?: Snippet;
        children: Snippet;
    } = $props();
</script>

<div class={[fill && "flex min-h-0 flex-1 flex-col", className]}>
    {#if !loading}
        {@render children()}
    {/if}
</div>
