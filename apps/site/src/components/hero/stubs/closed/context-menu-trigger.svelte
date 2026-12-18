<script lang="ts">
    import type { ComponentProps } from "svelte";
    import Trigger from "./trigger.svelte";

    let {
        ref = $bindable(null),
        ...rest
    }: ComponentProps<typeof Trigger> = $props();
</script>

<Trigger as="div" bind:ref {...rest} />
