<script lang="ts">
    import { useHeaderActions } from "$lib/components/sidebar/header-actions";
    import page from "./metrics-page.html?raw";
    import toolbar from "./metrics-toolbar.html?raw";

    // The project's metrics page as the Observe chapter shows it, captured from the real page
    // (charts drawn by TanStack Charts' SVG renderer), so its charts, table and live queries stay
    // out of the hero. The time axis is stored as minutes before now: `{time:-20}`.

    const now = Date.now();

    const html = page.replace(
        /\{time:(-?\d+)\}/g,
        (_, minutes: string) =>
            new Date(now + Number(minutes) * 60_000).toLocaleString(
                undefined,
                {
                    hour: "2-digit",
                    minute: "2-digit",
                },
            ),
    );

    useHeaderActions(actions);
</script>

{#snippet actions()}
    {@html toolbar}
{/snippet}

{@html html}
