<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";
    import { cn, type WithElementRef } from "$lib/utils.js";

    let {
        ref = $bindable(null),
        children,
        child,
        class: className,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLElement>> & {
        child?: Snippet<[{ props: HTMLAttributes<HTMLElement> }]>;
    } = $props();

    const mergedProps = $derived({
        class: cn(
            "block h-8 shrink-0 truncate rounded-lg px-2 text-xs leading-8 font-medium text-sidebar-foreground outline-hidden ring-sidebar-ring transition-[margin,opacity] duration-200 ease-linear group-data-[collapsible=icon]:-mt-8 group-data-[collapsible=icon]:opacity-0 focus-visible:ring-2 [&>svg]:inline [&>svg]:size-4 [&>svg]:align-middle",
            className,
        ),
        "data-slot": "sidebar-group-label",
        "data-sidebar": "group-label",
        ...restProps,
    });
</script>

{#if child}
    {@render child({ props: mergedProps })}
{:else}
    <div bind:this={ref} {...mergedProps}>
        {@render children?.()}
    </div>
{/if}
