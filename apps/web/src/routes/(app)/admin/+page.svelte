<script lang="ts">
    import { orpc } from "$lib/api/orpc";
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import { Badge } from "$lib/components/ui/badge";
    import {
        Empty,
        EmptyHeader,
        EmptyMedia,
        EmptyTitle,
    } from "$lib/components/ui/empty";
    import {
        Frame,
        FrameHeader,
        FramePanel,
        FrameTitle,
    } from "$lib/components/ui/frame";
    import { Separator } from "$lib/components/ui/separator";
    import { Skeleton } from "$lib/components/ui/skeleton";
    import { jobLabels } from "$lib/deployments/labels";
    import { ago } from "$lib/format";
    import { createQuery } from "@tanstack/svelte-query";
    import CheckCircle from "phosphor-svelte/lib/CheckCircleIcon";

    let { data } = $props();

    const overviewQuery = createQuery(() =>
        orpc.admin.overview.queryOptions({ refetchInterval: 30_000 }),
    );

    const releaseQuery = createQuery(() =>
        orpc.admin.latestRelease.queryOptions(),
    );

    const overview = $derived(overviewQuery.data);

    // Compared as versions, so a build newer than the latest release isn't told to update.
    const update = $derived(
        releaseQuery.data &&
            releaseQuery.data.version.localeCompare(
                __APP_VERSION__,
                "en",
                { numeric: true },
            ) > 0
            ? releaseQuery.data
            : undefined,
    );

    type Overview = NonNullable<typeof overview>;

    // Stand-in values that give the skeleton the real shape.
    const placeholder: Overview = {
        counts: {
            users: 10,
            organizations: 10,
            clusters: 10,
            resources: 10,
        },
        troubled: [],
        workerRunning: true,
        cache: "connected",
        postgres: "18.1",
    };

    const stats = [
        { label: "Users", count: "users", href: "/admin/users" },
        {
            label: "Organizations",
            count: "organizations",
            href: "/admin/organizations",
        },
        {
            label: "Clusters",
            count: "clusters",
            href: "/admin/organizations",
        },
        {
            label: "Resources",
            count: "resources",
            href: "/admin/organizations",
        },
    ] as const;

    const cacheBadges = {
        connected: { variant: "success", label: "Connected" },
        unreachable: { variant: "error", label: "Unreachable" },
        unused: { variant: "secondary", label: "Not used" },
    } as const;
</script>

<svelte:head><title>Admin / Clowder</title></svelte:head>

{#snippet troubleRow(
    title: string,
    place: string,
    stuck: boolean,
    createdAt: Date,
    href?: string,
)}
    <div class="flex min-w-0 items-center gap-3 p-3">
        <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium leading-5">
                {#if href}
                    <a {href} class="hover:underline">{title}</a>
                {:else}
                    {title}
                {/if}
            </p>
            <p
                class="mt-1 truncate text-xs leading-5 text-muted-foreground"
            >
                {place}
            </p>
        </div>
        <Badge variant={stuck ? "warning" : "error"}>
            {stuck ? "Stuck in queue" : "Failed"}
        </Badge>
        <time
            class="text-xs whitespace-nowrap text-muted-foreground"
            datetime={createdAt.toISOString()}
        >
            {ago(createdAt, Date.now())}
        </time>
    </div>
{/snippet}

{#snippet totals(counts: Overview["counts"])}
    <div
        class="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-4"
    >
        {#each stats as stat (stat.label)}
            <a
                href={stat.href}
                class="flex items-baseline justify-between gap-2 bg-card px-4 py-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground"
            >
                {stat.label}
                <span
                    class="text-lg font-semibold tabular-nums text-foreground"
                >
                    {counts[stat.count]}
                </span>
            </a>
        {/each}
    </div>
{/snippet}

{#snippet status(instance: Overview)}
    <dl
        class="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 text-sm [&>dd]:justify-self-end [&>dt]:text-muted-foreground"
    >
        <dt>Version</dt>
        <dd class="flex items-center gap-2">
            {#if update}
                <a
                    href={update.url}
                    target="_blank"
                    rel="noopener"
                    class="underline underline-offset-4"
                >
                    Update to {update.version}
                </a>
            {/if}
            {__APP_VERSION__}
        </dd>
        <dt>Worker</dt>
        <dd>
            <Badge
                variant={instance.workerRunning ? "success" : "error"}
            >
                {instance.workerRunning ? "Running" : "Not running"}
            </Badge>
        </dd>
        <dt>Dragonfly</dt>
        <dd>
            <Badge variant={cacheBadges[instance.cache].variant}>
                {cacheBadges[instance.cache].label}
            </Badge>
        </dd>
        <dt>PostgreSQL</dt>
        <dd>{instance.postgres}</dd>
    </dl>
{/snippet}

<div class="w-full space-y-6 pt-6">
    {#if overviewQuery.isError}
        <Alert variant="error">
            <AlertDescription>
                {overviewQuery.error.message}
            </AlertDescription>
        </Alert>
    {/if}

    {#if overview}
        {@render totals(overview.counts)}
    {:else if overviewQuery.isPending}
        <Skeleton loading label="Loading totals">
            {@render totals(placeholder.counts)}
        </Skeleton>
    {/if}

    <div class="grid items-start gap-6 lg:grid-cols-3">
        <Frame class="lg:col-span-2">
            <FrameHeader>
                <FrameTitle><h2>Needs attention</h2></FrameTitle>
            </FrameHeader>
            <FramePanel class="overflow-hidden p-0">
                {#if overviewQuery.isPending}
                    <Skeleton
                        loading
                        count={4}
                        gap={1}
                        label="Loading what needs attention"
                    >
                        {@render troubleRow(
                            "Resource name",
                            "Organization · cluster",
                            false,
                            new Date(),
                        )}
                    </Skeleton>
                {:else if overview?.troubled.length}
                    <ul>
                        {#each overview.troubled as item, index (item.id)}
                            <li class="min-w-0">
                                {#if index > 0}<Separator />{/if}
                                <!-- A deployment only opens in the organization it belongs to. -->
                                {@render troubleRow(
                                    item.resourceName ??
                                        jobLabels.get(item.name) ??
                                        item.name,
                                    `${item.organizationName} · ${item.clusterName}`,
                                    item.status === "queued",
                                    item.createdAt,
                                    item.organizationId ===
                                        data.activeOrganizationId
                                        ? `/deployments/${item.id}`
                                        : undefined,
                                )}
                            </li>
                        {/each}
                    </ul>
                {:else if overview}
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <CheckCircle aria-hidden="true" />
                            </EmptyMedia>
                            <EmptyTitle>
                                Nothing needs attention
                            </EmptyTitle>
                        </EmptyHeader>
                    </Empty>
                {/if}
            </FramePanel>
        </Frame>

        <Frame>
            <FrameHeader>
                <FrameTitle><h2>Instance</h2></FrameTitle>
            </FrameHeader>
            <FramePanel>
                {#if overview}
                    {@render status(overview)}
                {:else if overviewQuery.isPending}
                    <Skeleton loading label="Loading instance status">
                        {@render status(placeholder)}
                    </Skeleton>
                {/if}
            </FramePanel>
        </Frame>
    </div>
</div>
