<script lang="ts">
    import ChartLine from "phosphor-svelte/lib/ChartLineIcon";
    import Plus from "phosphor-svelte/lib/PlusIcon";
    import RocketLaunch from "phosphor-svelte/lib/RocketLaunchIcon";
    import Stack from "phosphor-svelte/lib/StackIcon";
    import TreeStructure from "phosphor-svelte/lib/TreeStructureIcon";
    import { untrack } from "svelte";
    import { savePositions } from "$lib/components/canvas/graph";
    import { visit } from "./app-state.svelte";
    import { places } from "./backend";
    import Dashboard from "./dashboard.svelte";
    import { chapters, play, show, type Chapter } from "./story";
    import { navigate } from "./url.svelte";

    // The landing page's hero: the real dashboard, played like a person would use it. The tabs
    // jump to a chapter; the story carries on from there and loops.

    const icons = {
        Deploy: RocketLaunch,
        Connect: TreeStructure,
        Scale: Stack,
        Observe: ChartLine,
        Grow: Plus,
    };

    // The canvas reads its layout from the browser when the project opens, like after a visit to the
    // app; start it on the planned one, so every card lands where the server would place it.
    savePositions("shop", Object.fromEntries(places));

    let root = $state<HTMLElement>();

    let current = $state<Chapter>("Deploy");

    // Reduced motion holds a still chapter, starting on the one with the most to see.
    const still = matchMedia(
        "(prefers-reduced-motion: reduce)",
    ).matches;

    let start = $state<Chapter>(still ? "Grow" : "Deploy");

    // Bumped by every chapter click, so clicking the chapter already playing starts it again.
    let request = $state(0);

    // How long each chapter plays, for the active tab's progress bar: measured on the first loop,
    // then what the chapter last took.
    const lengths = new Map<Chapter, number>([
        ["Deploy", 9300],
        ["Connect", 10400],
        ["Scale", 6200],
        ["Observe", 4100],
        ["Grow", 8800],
    ]);

    // Bumped every time a chapter starts, so its bar starts again from empty.
    let run = $state(0);

    let startedAt = 0;

    function begin(chapter: Chapter) {
        const now = performance.now();

        if (startedAt && chapter !== current)
            lengths.set(current, now - startedAt);
        startedAt = now;
        current = chapter;
        run += 1;
    }

    $effect(() => {
        if (!root) return;

        void request;

        const controller = new AbortController();
        const from = start;

        const stage = {
            root,
            navigate,
            visit,
            signal: controller.signal,
        };

        if (still) {
            untrack(() => show(stage, from, begin));

            return;
        }

        // Untracked: the story reads and writes the dashboard's state, which must not restart it.
        untrack(() => void play(stage, from, begin));

        return () => controller.abort();
    });
</script>

<p class="sr-only">
    A Clowder dashboard playing on its own: a repository is deployed
    from the add palette, PostgreSQL is added and connected, the
    storefront scales to three replicas, its metrics show, and the
    project grows.
</p>

<Dashboard bind:root>
    {#snippet overlay()}
        <div
            class="absolute bottom-5 left-1/2 z-50 flex -translate-x-1/2 gap-1 max-sm:static max-sm:mx-auto max-sm:mt-3 max-sm:w-fit max-sm:translate-x-0 rounded-xl border bg-popover p-1 text-sm shadow-lg/5"
            role="group"
            aria-label="Story chapters"
        >
            {#each chapters as chapter (chapter)}
                {@const Icon = icons[chapter]}
                <button
                    type="button"
                    aria-pressed={current === chapter}
                    class="relative flex items-center gap-2 overflow-hidden rounded-lg px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
                    onclick={() => {
                        // A chapter cut short says nothing about its length.
                        startedAt = 0;
                        start = chapter;
                        request += 1;
                    }}
                >
                    <Icon class="size-4" aria-hidden="true" />
                    <span class="max-sm:sr-only">{chapter}</span>
                    {#if current === chapter && !still}
                        {#key run}
                            <span
                                class="progress absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary"
                                style:animation-duration="{lengths.get(
                                    chapter,
                                )}ms"
                                aria-hidden="true"
                            ></span>
                        {/key}
                    {/if}
                </button>
            {/each}
        </div>
    {/snippet}
</Dashboard>

<style>
    .progress {
        animation: progress linear forwards;
    }

    @keyframes progress {
        from {
            transform: scaleX(0);
        }

        to {
            transform: scaleX(1);
        }
    }
</style>
