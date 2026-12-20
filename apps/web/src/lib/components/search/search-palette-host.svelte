<!-- Listens for Ctrl/Cmd+K and ?palette=true, loading the heavy Command dialog only on first open. -->
<script lang="ts">
    import { parseAsBoolean, useQueryState } from "nuqs-svelte";
    import type { Component } from "svelte";

    const open = useQueryState(
        "palette",
        parseAsBoolean
            .withDefault(false)
            .withOptions({ scroll: false }),
    );

    let Palette = $state<Component>();

    $effect(() => {
        if (open.current && !Palette) {
            void import("./search-palette.svelte").then((mod) => {
                Palette = mod.default;
            });
        }
    });
</script>

<svelte:window
    onkeydown={(event) => {
        if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "k"
        ) {
            event.preventDefault();
            void open.set(open.current ? null : true);
        }
    }}
/>

{#if Palette}
    <Palette />
{/if}
