<script lang="ts">
    import type { Snippet } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";
    import { cn } from "$lib/utils";

    export type TableVariant = "default" | "card";

    interface Props extends HTMLAttributes<HTMLTableElement> {
        children?: Snippet;
        variant?: TableVariant;
    }

    let {
        class: className,
        variant = "default",
        children,
        ...restProps
    }: Props = $props();
</script>

<div
    class={cn(
        "relative w-full overflow-x-auto",
        variant === "card" &&
            "rounded-xl border bg-card bg-clip-padding shadow-xs/5 before:pointer-events-none before:absolute before:inset-0 before:rounded-[calc(var(--radius-xl)-1px)] before:shadow-[0_1px_--theme(--color-black/4%)] dark:before:shadow-[0_-1px_--theme(--color-white/6%)]",
    )}
    data-slot="table-container"
    data-variant={variant}
>
    <table
        class={cn("w-full caption-bottom text-sm", className)}
        data-slot="table"
        {...restProps}
    >
        {@render children?.()}
    </table>
</div>
