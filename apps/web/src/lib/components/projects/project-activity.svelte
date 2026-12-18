<!-- Railway's Activity panel: a card beside the project's view with its deployments and changes. -->
<script lang="ts">
    import { resourceHref } from "$lib/api/hrefs";
    import { orpc } from "$lib/api/orpc";
    import { useEnvironment } from "$lib/components/canvas/environment.svelte";
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import {
        Avatar,
        AvatarFallback,
        AvatarImage,
    } from "$lib/components/ui/avatar";
    import { Button } from "$lib/components/ui/button";
    import {
        Select,
        SelectContent,
        SelectItem,
        SelectTrigger,
        SelectValue,
    } from "$lib/components/ui/select";
    import { Skeleton } from "$lib/components/ui/skeleton";
    import { ago } from "$lib/format";
    import {
        changedTargets,
        describeTargets,
        groupActivity,
        resourceColor,
        type ActivityEvent,
    } from "$lib/projects/activity";
    import { auditActions } from "@clowder/db/audit-actions";
    import type { DeploymentStatus } from "@clowder/db/schema/index";
    import {
        createInfiniteQuery,
        createQuery,
    } from "@tanstack/svelte-query";
    import {
        parseAsString,
        parseAsStringLiteral,
        useQueryStates,
    } from "nuqs-svelte";
    import CheckCircle from "phosphor-svelte/lib/CheckCircleIcon";
    import CircleNotch from "phosphor-svelte/lib/CircleNotchIcon";
    import GitCommit from "phosphor-svelte/lib/GitCommitIcon";
    import Plus from "phosphor-svelte/lib/PlusIcon";
    import Prohibit from "phosphor-svelte/lib/ProhibitIcon";
    import Trash from "phosphor-svelte/lib/TrashIcon";
    import X from "phosphor-svelte/lib/XIcon";
    import XCircle from "phosphor-svelte/lib/XCircleIcon";
    import { onMount, type Component } from "svelte";

    let {
        projectId,
        docked,
        onclose,
    }: {
        projectId: string;
        /** Beside the view, or floating over it where there's no room. */
        docked: boolean;
        onclose: () => void;
    } = $props();

    type Look = { label: string; icon: Component; tone: string };

    const deploymentLooks: Record<DeploymentStatus, Look> = {
        queued: {
            label: "Deployment queued",
            icon: CircleNotch,
            tone: "text-muted-foreground",
        },
        running: {
            label: "Deploying",
            icon: CircleNotch,
            tone: "text-info-foreground",
        },
        ready: {
            label: "Deployment successful",
            icon: CheckCircle,
            tone: "text-success-foreground",
        },
        failed: {
            label: "Deployment failed",
            icon: XCircle,
            tone: "text-destructive-foreground",
        },
        cancelled: {
            label: "Deployment cancelled",
            icon: Prohibit,
            tone: "text-muted-foreground",
        },
    };

    const changeIcons = {
        created: { icon: Plus, tone: "text-info-foreground" },
        removed: { icon: Trash, tone: "text-muted-foreground" },
        changed: { icon: GitCommit, tone: "text-muted-foreground" },
    };

    function look(event: ActivityEvent) {
        if (event.kind === "deployment") {
            const found = deploymentLooks[event.status ?? "queued"];

            return { ...found, textTone: found.tone };
        }

        return {
            ...changeIcons[event.kind],
            label: event.action ? auditActions[event.action] : "",
            textTone: "",
        };
    }

    const kinds = [
        { value: "all", label: "All activity" },
        { value: "deployment", label: "Deployments" },
        { value: "created", label: "Created" },
        { value: "removed", label: "Removed" },
        { value: "changed", label: "Changes" },
    ] as const;

    const filters = useQueryStates(
        {
            activityKind: parseAsStringLiteral(
                kinds.map((kind) => kind.value),
            ).withDefault("all"),
            activityResource: parseAsString.withDefault("all"),
        },
        { shallow: true, scroll: false },
    );

    const kind = $derived(filters.activityKind.current);

    const resourceId = $derived(filters.activityResource.current);

    const activity = createInfiniteQuery(() =>
        orpc.projects.listActivity.infiniteOptions({
            input: (
                cursor: { at: string; id: string } | undefined,
            ) => ({
                projectId,
                cursor,
                kind: kind === "all" ? undefined : kind,
                resourceId:
                    resourceId === "all" ? undefined : resourceId,
            }),
            initialPageParam: undefined,
            getNextPageParam: (last) => last.nextCursor ?? undefined,
            staleTime: 0,
            // Deployments push updates; teammates' edits have no stream.
            refetchInterval: 15_000,
        }),
    );

    const environment = useEnvironment();

    // The feed covers the whole project; the filter offers the environment on screen.
    const resourcesQuery = createQuery(() =>
        orpc.resources.listResources.queryOptions({
            input: {
                projectId,
                environmentId: environment.current ?? undefined,
            },
        }),
    );

    const resourceItems = $derived([
        { value: "all", label: "All resources" },
        ...(resourcesQuery.data ?? []).map((resource) => ({
            value: resource.id,
            label: resource.name,
        })),
    ]);

    const items = $derived(
        groupActivity(
            activity.data?.pages.flatMap(({ events }) => events) ??
                [],
        ),
    );

    /** The resource's card on the canvas. A floating panel would cover it, so only a docked one stays open. */
    function openHref(id: string) {
        const params = new URLSearchParams();

        if (docked) params.set("activity", "true");

        if (kind !== "all") params.set("activityKind", kind);

        if (resourceId !== "all")
            params.set("activityResource", resourceId);

        // One from another environment switches to it by itself.
        if (
            environment.current &&
            resourcesQuery.data?.some(
                (resource) => resource.id === id,
            )
        )
            params.set("env", environment.current);

        const rest = params.toString();

        return `${resourceHref(projectId, id)}${rest ? `&${rest}` : ""}`;
    }

    let now = $state(Date.now());

    onMount(() => {
        const clock = setInterval(() => (now = Date.now()), 30_000);

        return () => clearInterval(clock);
    });
</script>

{#snippet dot(id: string)}
    <span
        class={[
            "block size-2 shrink-0 rounded-full",
            resourceColor(id),
        ]}
        aria-hidden="true"
    ></span>
{/snippet}

{#snippet when(event: ActivityEvent)}
    <time
        datetime={new Date(event.at).toISOString()}
        title={new Date(event.at).toLocaleString()}
    >
        {ago(event.at, now)}
    </time>
{/snippet}

{#snippet actorName(event: ActivityEvent)}
    {event.actor?.name ??
        (event.actor?.type === "api_key"
            ? "API key"
            : "Former member")}
{/snippet}

<aside
    class={[
        "flex w-80 max-w-full shrink-0 flex-col overflow-hidden rounded-t-xl border bg-background bg-clip-padding md:rounded-xl",
        docked
            ? "shadow-xs/5"
            : "absolute inset-y-0 right-0 z-40 shadow-lg/5 max-sm:w-full",
    ]}
    aria-labelledby="project-activity-title"
>
    <header
        class="flex shrink-0 items-center justify-between ps-5 pe-3 pt-3"
    >
        <h2 id="project-activity-title" class="font-semibold">
            Activity
        </h2>
        <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Close activity"
            onclick={onclose}
        >
            <X class="size-4" aria-hidden="true" />
        </Button>
    </header>
    <div class="flex shrink-0 gap-2 px-5 pt-2 pb-3">
        <Select
            items={[...kinds]}
            bind:value={
                () => kind,
                (value) =>
                    filters.set({
                        activityKind:
                            kinds.find((item) => item.value === value)
                                ?.value ?? "all",
                    })
            }
        >
            <SelectTrigger
                size="sm"
                class="w-0 min-w-0 flex-1"
                aria-label="Filter by activity"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {#each kinds as item (item.value)}
                    <SelectItem value={item.value} label={item.label}>
                        {item.label}
                    </SelectItem>
                {/each}
            </SelectContent>
        </Select>
        <Select
            items={resourceItems}
            bind:value={
                () => resourceId,
                (value) =>
                    filters.set({
                        activityResource: String(value ?? "all"),
                    })
            }
        >
            <SelectTrigger
                size="sm"
                class="w-0 min-w-0 flex-1"
                aria-label="Filter by resource"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {#each resourceItems as item (item.value)}
                    <SelectItem value={item.value} label={item.label}>
                        {item.label}
                    </SelectItem>
                {/each}
            </SelectContent>
        </Select>
    </div>
    <div class="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {#if activity.error}
            <Alert variant="error">
                <AlertDescription>
                    {activity.error.message}
                </AlertDescription>
            </Alert>
        {/if}
        {#if activity.isPending}
            <Skeleton loading count={6} label="Loading activity">
                <div
                    class="grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-4 px-2 py-4"
                >
                    <span class="size-5 rounded-full"></span>
                    <div class="space-y-1">
                        <p class="w-fit text-sm font-semibold">api</p>
                        <p class="w-fit text-sm">
                            Deployment successful
                        </p>
                        <p class="w-fit text-xs">2 hr. ago</p>
                    </div>
                </div>
            </Skeleton>
        {:else if activity.isSuccess && items.length === 0}
            <p
                class="py-12 text-center text-sm text-muted-foreground"
            >
                {kind === "all" && resourceId === "all"
                    ? "Nothing has happened yet"
                    : "No matching activity"}
            </p>
        {:else}
            <ul class="space-y-1">
                {#each items as item (item.type === "event" ? item.event.id : `changes-${item.events.at(-1)?.id}`)}
                    {#if item.type === "changes"}
                        {@const newest = item.events[0]!}
                        <li
                            class="grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-4 rounded-lg border bg-card px-2 py-4"
                        >
                            <GitCommit
                                class="size-5 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <div class="min-w-0 space-y-2">
                                <p class="text-sm">
                                    <span class="font-semibold">
                                        {item.events.length} changes
                                    </span>
                                    across {describeTargets(
                                        item.events,
                                    )}
                                </p>
                                <div
                                    class="flex flex-wrap items-center gap-1.5"
                                >
                                    {#each changedTargets(item.events) as target (target.id)}
                                        {#if target.open}
                                            <a
                                                href={openHref(
                                                    target.id ?? "",
                                                )}
                                                class="block"
                                                title={target.name}
                                                aria-label={`Open ${target.name}`}
                                            >
                                                {@render dot(
                                                    target.id ?? "",
                                                )}
                                            </a>
                                        {:else}
                                            <!-- Environments, groups and removed resources have no card to open. -->
                                            <span
                                                class="max-w-full truncate text-xs text-muted-foreground"
                                            >
                                                {target.name}
                                            </span>
                                        {/if}
                                    {/each}
                                </div>
                                <p
                                    class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
                                >
                                    <Avatar class="size-4">
                                        {#if newest.actor?.image}
                                            <AvatarImage
                                                src={newest.actor
                                                    .image}
                                                alt=""
                                            />
                                        {/if}
                                        <AvatarFallback
                                            class="text-[0.5rem]"
                                        >
                                            {(
                                                newest.actor?.name ??
                                                "A"
                                            )
                                                .slice(0, 1)
                                                .toUpperCase()}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span class="truncate">
                                        {@render actorName(newest)}
                                    </span>
                                    &middot;
                                    <span class="shrink-0">
                                        {@render when(newest)}
                                    </span>
                                </p>
                            </div>
                        </li>
                    {:else}
                        {@const event = item.event}
                        {@const shown = look(event)}
                        {@const Icon = shown.icon}
                        <li
                            class="grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-4 px-2 py-4"
                        >
                            <Icon
                                class={[
                                    "size-5",
                                    shown.tone,
                                    event.status === "running" &&
                                        "animate-spin motion-reduce:animate-none",
                                ]}
                                aria-hidden="true"
                            />
                            <div class="min-w-0 space-y-1">
                                {#if event.target.open && event.target.id}
                                    <a
                                        href={openHref(
                                            event.target.id,
                                        )}
                                        class="flex w-fit max-w-full items-center gap-2 text-sm font-semibold hover:underline"
                                    >
                                        {@render dot(event.target.id)}
                                        <span class="truncate">
                                            {event.target.name}
                                        </span>
                                    </a>
                                {:else}
                                    <p
                                        class="truncate text-sm font-semibold"
                                    >
                                        {event.target.name}
                                    </p>
                                {/if}
                                <p
                                    class={[
                                        "text-sm",
                                        shown.textTone,
                                    ]}
                                >
                                    {shown.label}
                                </p>
                                <p
                                    class="truncate text-xs text-muted-foreground"
                                >
                                    {#if event.actor}
                                        {@render actorName(event)}
                                        &middot;
                                    {/if}
                                    {@render when(event)}
                                </p>
                            </div>
                        </li>
                    {/if}
                {/each}
            </ul>
            {#if activity.hasNextPage}
                <Button
                    variant="outline"
                    size="sm"
                    class="mt-3 w-full"
                    loading={activity.isFetchingNextPage}
                    onclick={() => activity.fetchNextPage()}
                >
                    Load older
                </Button>
            {/if}
        {/if}
    </div>
</aside>
