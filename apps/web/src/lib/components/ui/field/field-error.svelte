<script lang="ts">
    import { Field as FieldPrimitive } from "@shardsui/svelte/field";
    import type { ComponentProps } from "svelte";
    import { cn } from "$lib/utils";

    let {
        ref = $bindable(null),
        class: className,
        // Ours are rendered only when there's an error; left out, native validity would hide them.
        match = true,
        ...restProps
    }: ComponentProps<typeof FieldPrimitive.Error> = $props();
</script>

<FieldPrimitive.Error
    bind:ref
    {match}
    class={cn("text-destructive-foreground text-xs", className)}
    data-slot="field-error"
    {...restProps}
/>
