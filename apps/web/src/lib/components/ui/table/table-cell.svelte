<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLTdAttributes } from "svelte/elements";
    import { cn } from "$lib/utils";

    interface Props extends HTMLTdAttributes {
        children?: Snippet;
    }

    let {
        class: className,
        children,
        ...restProps
    }: Props = $props();
</script>

<td
    class={cn(
        "whitespace-nowrap bg-clip-padding p-2.5 in-data-[variant=card]:px-3.5 in-data-[variant=card]:py-3 in-data-[slot=table-footer]:py-3.5 align-middle leading-none has-[[role=checkbox]]:w-px last:has-[[role=checkbox]]:ps-0 first:has-[[role=checkbox]]:pe-0",
        className,
    )}
    data-slot="table-cell"
    {...restProps}
>
    {@render children?.()}
</td>
