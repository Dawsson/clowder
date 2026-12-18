<script lang="ts" module>
    // The add palette's combobox scrolls its highlighted item into view as the story types, and
    // scrollIntoView scrolls the landing page with it, dragging a reader back to the hero.
    const scrollIntoView = Element.prototype.scrollIntoView;

    Element.prototype.scrollIntoView = function (arg) {
        if (!this.closest(".hero-dashboard"))
            scrollIntoView.call(this, arg);
    };
</script>

<script lang="ts">
    import CanvasPage from "$lib/../routes/(app)/projects/[projectId]/canvas/+page.svelte";
    import AppShell from "$lib/components/sidebar/app-shell.svelte";
    import ProjectSidebar from "$lib/components/sidebar/project-sidebar.svelte";
    import { QueryClientProvider } from "@tanstack/svelte-query";
    import { NuqsCustomAdapter } from "nuqs-svelte/adapters/custom";
    import IconContext from "phosphor-svelte/lib/IconContext";
    import type { Snippet } from "svelte";
    import { queryClient } from "./api";
    import { page } from "./app-state.svelte";
    import { url } from "./url.svelte";
    import MetricsPage from "./metrics.svelte";

    // The dashboard as it runs at /projects/shop: the app's own shell, sidebar and project pages,
    // drawn at a desktop size and scaled to the frame. Its URL state lives in memory, so the story
    // (and the dashboard's own controls) change it without touching the landing page's address.

    let {
        overlay,
        root = $bindable(),
    }: { overlay?: Snippet; root?: HTMLElement } = $props();

    const width = 1280;

    const height = 760;

    let frameWidth = $state(width);

    // The whole dashboard always shows; a phone sees it small rather than a sliver of it.
    const scale = $derived(Math.min(frameWidth / width, 1));

    // nuqs builds each update from the snapshot, which would otherwise be the landing page's own URL.
    const adapter = {
        searchParams: () => url.search,
        getSearchParamsSnapshot: () =>
            new URLSearchParams(url.search),
        updateUrl: (search: URLSearchParams) =>
            (url.search = new URLSearchParams(search)),
    };

    const user = { name: "Ada Lovelace", email: "ada@example.com" };
</script>

<div class="hero-frame relative" bind:clientWidth={frameWidth}>
    <div
        class="overflow-hidden"
        style:width="{width * scale}px"
        style:height="{height * scale}px"
    >
        <div
            class="relative origin-top-left"
            style:width="{width}px"
            style:height="{height}px"
            style:--frame-scale={scale}
            style:transform="scale(var(--frame-scale))"
        >
            <!-- inert: the story drives it, so its links and controls never take the landing page anywhere.
                 data-shards-ui-portal: dialogs, menus and toasts portal here instead of to <body>. -->
            <div
                bind:this={root}
                class="hero-dashboard relative size-full overflow-hidden"
                inert
                data-shards-ui-portal
            >
                <!-- The web app's root layout icon defaults (apps/web/src/routes/+layout.svelte). -->
                <IconContext
                    values={{
                        weight: "bold",
                        size: 24,
                        "aria-hidden": "true",
                    }}
                >
                    <NuqsCustomAdapter {adapter}>
                        <QueryClientProvider client={queryClient}>
                            <AppShell
                                bleed={page.route.id?.endsWith(
                                    "canvas",
                                )}
                                fullWidth
                            >
                                {#snippet sidebar()}
                                    <ProjectSidebar {user} />
                                {/snippet}
                                {#if page.route.id?.endsWith("metrics")}
                                    <MetricsPage />
                                {:else}
                                    <CanvasPage />
                                {/if}
                            </AppShell>
                        </QueryClientProvider>
                    </NuqsCustomAdapter>
                </IconContext>
            </div>
        </div>
    </div>
    <!-- Outside the scaled picture, so its controls stay full size on a phone. -->
    {@render overlay?.()}
</div>

<style>
    /* The shell sizes itself to the viewport; here the viewport is the frame. */
    .hero-dashboard :global(.rsb-shell),
    .hero-dashboard :global(.h-dvh) {
        height: 100%;
        min-height: 0;
    }

    /* Nothing to resize in a dashboard the story drives. */
    .hero-dashboard :global(.rsb-handle) {
        display: none;
    }

    /* The frame scales the dashboard down, and pixelated scaling drops whole rows and columns of the one-pixel dots. */
    .hero-dashboard :global(.svelte-flow__background canvas) {
        image-rendering: auto;
    }

    /* Svelte Flow measures handles on screen, so the frame's scale shrinks their offsets; dividing by it
       puts the edges back on the cards' borders. 3px is half a handle, which centers it. */
    .hero-dashboard :global(.svelte-flow__handle) {
        inset: auto;
        top: calc((var(--handle-y) - 3px) / var(--frame-scale));
        left: calc((var(--handle-x) - 3px) / var(--frame-scale));
        transform: none;
        --handle-x: 50%;
        --handle-y: 50%;
    }

    .hero-dashboard :global(.svelte-flow__handle-top) {
        --handle-y: 0%;
    }

    .hero-dashboard :global(.svelte-flow__handle-right) {
        --handle-x: 100%;
    }

    .hero-dashboard :global(.svelte-flow__handle-bottom) {
        --handle-y: 100%;
    }

    .hero-dashboard :global(.svelte-flow__handle-left) {
        --handle-x: 0%;
    }
</style>
