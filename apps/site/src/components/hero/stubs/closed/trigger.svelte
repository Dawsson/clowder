<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";

    // The trigger as shards-ui renders it while its popup is closed: the same element and attributes.
    let {
        as = "button",
        ref = $bindable(null),
        children,
        ...rest
    }: Omit<HTMLAttributes<HTMLElement>, "children"> & {
        as?: string;
        ref?: HTMLElement | null;
        children?: Snippet<[{ open: false; disabled: false }]>;
    } = $props();
</script>

<svelte:element this={as} bind:this={ref} {...rest}>
    {@render children?.({ open: false, disabled: false })}
</svelte:element>
