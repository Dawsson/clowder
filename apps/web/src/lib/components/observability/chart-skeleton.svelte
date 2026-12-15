<script lang="ts">
    import { Skeleton } from "$lib/components/ui/skeleton";
    import { cn } from "$lib/utils";

    let {
        label = "Loading chart",
        compact = false,
        legend = false,
        class: className,
    }: {
        label?: string;
        compact?: boolean;
        /** Reserves the row a loaded chart's legend takes. */
        legend?: boolean;
        /** Size of a compact chart, matching MetricChart's `class`. */
        class?: string;
    } = $props();

    // A calm, still silhouette of the loaded chart: tick labels, one soft line, and its legend.
    const curve =
        "M 0 32 C 16 20, 24 46, 42 52 C 60 58, 70 38, 88 42 C 106 46, 114 28, 132 24 C 150 20, 166 34, 184 62 C 204 94, 224 128, 246 130 C 266 132, 280 110, 298 94 C 312 82, 326 92, 340 98 C 354 104, 366 92, 382 84 C 398 76, 416 92, 434 96 C 450 100, 464 84, 480 86";

    const compactCurve =
        "M 0 26 C 14 16, 22 32, 38 30 C 54 28, 62 12, 78 16 C 96 20, 108 36, 126 32 C 144 28, 154 14, 174 16 C 192 18, 202 30, 220 26 C 228 24, 234 20, 240 22";

    const yTicks = ["w-5", "w-7", "w-5", "w-7", "w-5"];

    const xTicks = ["w-9", "w-11", "w-10", "w-11", "w-9"];
</script>

<Skeleton
    loading
    {label}
    class={compact ? (className ?? "h-10 w-full") : "min-w-0 w-full"}
>
    {#snippet skeleton()}
        {#if compact}
            <div
                class="relative size-full min-w-0 overflow-hidden"
                aria-hidden="true"
            >
                <svg
                    class="absolute inset-0 size-full text-foreground/10"
                    viewBox="0 0 240 40"
                    preserveAspectRatio="none"
                    fill="none"
                >
                    <path
                        d={compactCurve}
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                        vector-effect="non-scaling-stroke"
                    />
                </svg>
            </div>
        {:else}
            <div
                class="min-w-0 w-full select-none"
                aria-hidden="true"
            >
                <div class="relative h-40 w-full sm:h-48">
                    <div
                        class="absolute inset-y-2 left-0 flex w-8 flex-col justify-between"
                    >
                        {#each yTicks as width, index (index)}
                            <span
                                class={cn(
                                    "block h-1.5 rounded-full bg-foreground/10",
                                    width,
                                )}
                            ></span>
                        {/each}
                    </div>
                    <div
                        class="absolute top-4 bottom-7 left-10 right-3"
                    >
                        <svg
                            class="size-full text-foreground/10"
                            viewBox="0 0 480 160"
                            preserveAspectRatio="none"
                            fill="none"
                        >
                            <path
                                d={curve}
                                stroke="currentColor"
                                stroke-width="1.5"
                                stroke-linecap="round"
                                vector-effect="non-scaling-stroke"
                            />
                        </svg>
                    </div>
                    <div
                        class="absolute bottom-0 left-10 right-3 flex items-center justify-between"
                    >
                        {#each xTicks as width, index (index)}
                            <span
                                class={cn(
                                    "block h-1.5 rounded-full bg-foreground/10",
                                    width,
                                )}
                            ></span>
                        {/each}
                    </div>
                </div>
                {#if legend}
                    <div
                        class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1"
                    >
                        {#each { length: 3 }, index (index)}
                            <span
                                class="flex h-4 items-center gap-1.5"
                            >
                                <span
                                    class="size-2 rounded-full bg-foreground/10"
                                ></span>
                                <span
                                    class={cn(
                                        "block h-1.5 rounded-full bg-foreground/10",
                                        index === 1 ? "w-16" : "w-12",
                                    )}
                                ></span>
                            </span>
                        {/each}
                    </div>
                {/if}
            </div>
        {/if}
    {/snippet}
    {#snippet children()}{/snippet}
</Skeleton>
