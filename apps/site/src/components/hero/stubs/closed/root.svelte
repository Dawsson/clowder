<script lang="ts">
    import type { Snippet } from "svelte";

    let {
        children,
    }: { children?: Snippet<[{ payload: undefined }]> } = $props();
</script>

{@render children?.({ payload: undefined })}
