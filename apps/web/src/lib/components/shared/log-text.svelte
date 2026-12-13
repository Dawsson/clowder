<script lang="ts">
    import { ansiSegments } from "$lib/resources/ansi";
    import { highlightParts } from "$lib/resources/logs";

    let { text, highlight }: { text: string; highlight: string } =
        $props();

    // Each coloured run, split again around the search matches.
    const parts = $derived(
        ansiSegments(text).flatMap((segment) =>
            highlightParts(segment.text, highlight).map(
                (part, index) => ({
                    ...segment,
                    text: part,
                    mark: index % 2 === 1,
                }),
            ),
        ),
    );
</script>

{#each parts as part, index (index)}<span
        class={part.class}
        style={part.style}
    >
        {#if part.mark}<mark
                class="rounded-xs bg-warning/40 text-inherit"
            >
                {part.text}
            </mark>{:else}{part.text}{/if}
    </span>{/each}
