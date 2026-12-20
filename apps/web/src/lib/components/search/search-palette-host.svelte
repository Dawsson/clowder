<!-- Listens for Ctrl/Cmd+K and ?palette=true, loading the heavy Command dialog only on first open. -->
<script lang="ts">
    import { Lazy } from "$lib/lazy.svelte";
    import { parseAsBoolean, useQueryState } from "nuqs-svelte";

    const open = useQueryState(
        "palette",
        parseAsBoolean
            .withDefault(false)
            .withOptions({ scroll: false }),
    );

    const palette = new Lazy(() => import("./search-palette.svelte"));

    $effect(() => {
        if (open.current) palette.load();
    });
</script>

<svelte:window
    onkeydown={(event) => {
        if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "k"
        ) {
            event.preventDefault();
            if (palette.error) palette.retry();

            void open.set(open.current ? null : true);
        }
    }}
/>

{#if palette.current}
    <palette.current />
{/if}
