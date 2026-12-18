<script lang="ts">
    import { onMount } from "svelte";
    import { savePositions } from "$lib/components/canvas/graph";
    import { visit } from "./app-state.svelte";
    import { places } from "./backend";
    import Dashboard from "./dashboard.svelte";
    import { record } from "./recorder";
    import { open, play } from "./story";
    import { navigate } from "./url.svelte";

    // Plays the story once on the real dashboard and records it, for scripts/capture-hero.mjs.

    // The canvas reads its layout from the browser when the project opens, like after a visit to the
    // app; start it on the planned one, so every card lands where the server would place it.
    savePositions("shop", Object.fromEntries(places));

    let root = $state<HTMLElement>();

    async function capture(element: HTMLElement) {
        const stage = { root: element, navigate, visit };

        await open(stage);

        const recorder = record(element);

        await play(stage, recorder.chapter);

        return recorder.stop();
    }

    onMount(() => {
        if (root)
            Object.assign(window, { heroCapture: capture(root) });
    });
</script>

<Dashboard bind:root />
