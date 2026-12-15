<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";
    import { cn } from "$lib/utils";

    interface Props extends HTMLAttributes<HTMLTableRowElement> {
        children?: Snippet;
    }

    let {
        class: className,
        children,
        ...restProps
    }: Props = $props();
</script>

<tr
    class={cn(
        "relative border-b transition-colors last:border-0 not-in-data-[slot=table-header]:hover:bg-[color-mix(in_srgb,var(--background),var(--color-black)_2%)] data-[state=selected]:bg-[color-mix(in_srgb,var(--background),var(--color-black)_4%)] dark:not-in-data-[slot=table-header]:hover:bg-[color-mix(in_srgb,var(--background),var(--color-white)_2%)] dark:data-[state=selected]:bg-[color-mix(in_srgb,var(--background),var(--color-white)_4%)]",
        className,
    )}
    data-slot="table-row"
    {...restProps}
>
    {@render children?.()}
</tr>
