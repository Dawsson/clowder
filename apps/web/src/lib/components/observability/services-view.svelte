<script module lang="ts">
    import type {
        ChartSeries,
        MetricUnit,
        ServiceRow,
    } from "$lib/observability";

    export type ServiceChart = {
        title: string;
        unit: MetricUnit;
        series: ChartSeries[];
    };
</script>

<script lang="ts">
    import MetricChart from "./metric-chart.svelte";
    import ServicesTable from "./services-table.svelte";
    import {
        Frame,
        FrameHeader,
        FramePanel,
        FrameTitle,
    } from "$lib/components/ui/frame";
    import { Input } from "$lib/components/ui/input";
    import ChartSkeleton from "./chart-skeleton.svelte";

    let {
        services,
        charts,
        loading,
        tableLoading = false,
        start,
        end,
        search = $bindable(""),
    }: {
        services: ServiceRow[];
        charts: ServiceChart[];
        loading: boolean;
        tableLoading?: boolean;
        start: number;
        end: number;
        search?: string;
    } = $props();

    let hoveredService = $state("");
</script>

<div class="grid shrink-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
    {#each charts as chart (chart.title)}
        <Frame class="min-w-0">
            <FrameHeader
                class="flex-row items-center justify-between gap-3"
            >
                <FrameTitle>{chart.title}</FrameTitle>
                <Input
                    aria-label="Filter services"
                    placeholder="Filter…"
                    bind:value={search}
                    class="max-w-40"
                />
            </FrameHeader>
            <FramePanel class="flex min-w-0 flex-1 flex-col p-4">
                {#if loading}
                    <ChartSkeleton label="Loading service metrics" />
                {:else}
                    <MetricChart
                        series={chart.series}
                        {start}
                        {end}
                        unit={chart.unit}
                        bind:hoveredMachine={hoveredService}
                        pickLines={false}
                    />
                {/if}
            </FramePanel>
        </Frame>
    {/each}
</div>

<ServicesTable
    data={services}
    loading={tableLoading}
    bind:search
    bind:hovered={hoveredService}
/>
