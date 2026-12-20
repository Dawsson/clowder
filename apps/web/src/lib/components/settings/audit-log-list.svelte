<!-- The entries of an organization's audit log, or of the install's own in the admin area. -->
<script lang="ts">
    import type { AppRouterClient } from "@clowder/api/routers/index";
    import { auditActions } from "@clowder/db/audit-actions";
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import { Badge } from "$lib/components/ui/badge";
    import { Button } from "$lib/components/ui/button";
    import { Card, CardPanel } from "$lib/components/ui/card";
    import {
        Empty,
        EmptyHeader,
        EmptyMedia,
        EmptyTitle,
    } from "$lib/components/ui/empty";
    import { Separator } from "$lib/components/ui/separator";
    import { Skeleton } from "$lib/components/ui/skeleton";
    import { ago } from "$lib/format";
    import ClockCounterClockwise from "phosphor-svelte/lib/ClockCounterClockwiseIcon";
    import KeyRound from "phosphor-svelte/lib/KeyIcon";
    import User from "phosphor-svelte/lib/UserIcon";
    import { onMount } from "svelte";

    let {
        log,
        entries,
        emptyTitle,
    }: {
        /** The infinite query the entries come from. */
        log: {
            error: Error | null;
            isSuccess: boolean;
            isPending: boolean;
            hasNextPage: boolean;
            isFetchingNextPage: boolean;
            fetchNextPage: () => void;
        };
        entries: Awaited<
            ReturnType<AppRouterClient["audit"]["list"]>
        >["entries"];
        emptyTitle: string;
    } = $props();

    let now = $state(Date.now());

    onMount(() => {
        const clock = setInterval(() => (now = Date.now()), 30_000);

        return () => clearInterval(clock);
    });

    /** `deleteVolumes: true` reads as "delete volumes: true". */
    function detailText(
        details: (typeof entries)[number]["details"],
    ) {
        return Object.entries(details ?? {}).map(
            ([key, value]) =>
                `${key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}: ${value}`,
        );
    }
</script>

{#if log.error}
    <Alert variant="error">
        <AlertDescription>{log.error.message}</AlertDescription>
    </Alert>
{/if}
{#if log.isSuccess && entries.length === 0}
    <Empty framed>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <ClockCounterClockwise aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
                {emptyTitle}
            </EmptyTitle>
        </EmptyHeader>
    </Empty>
{:else if log.isPending || entries.length}
    <Card>
        <CardPanel class="p-0">
            {#if log.isPending}
                <Skeleton
                    loading
                    count={8}
                    gap={1}
                    label="Loading audit log"
                >
                    <div
                        class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 p-3"
                    >
                        <span
                            class="size-10 rounded-full bg-muted"
                        ></span>
                        <div class="min-w-0">
                            <p
                                class="truncate text-sm font-medium leading-5"
                            >
                                Deployed resource api
                            </p>
                            <p
                                class="mt-1 truncate text-xs leading-5"
                            >
                                member@example.com · 203.0.113.7
                            </p>
                        </div>
                        <span class="text-xs">2 hr. ago</span>
                    </div>
                </Skeleton>
            {:else}
                <ul>
                    {#each entries as entry, index (entry.id)}
                        {@const meta = [
                            entry.actorEmail ??
                                entry.actorName ??
                                "Unnamed key",
                            ...(entry.ipAddress
                                ? [entry.ipAddress]
                                : []),
                            ...detailText(entry.details),
                        ].join(" · ")}
                        <li class="min-w-0">
                            {#if index > 0}<Separator />{/if}
                            <div
                                class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 p-3"
                            >
                                <span
                                    class="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                                >
                                    {#if entry.actorType === "api_key"}
                                        <KeyRound
                                            class="size-5"
                                            aria-label="API key"
                                        />
                                    {:else}
                                        <User
                                            class="size-5"
                                            aria-hidden="true"
                                        />
                                    {/if}
                                </span>
                                <div class="min-w-0">
                                    <p
                                        class="truncate text-sm leading-5"
                                        title={entry.targetId ??
                                            undefined}
                                    >
                                        {auditActions[entry.action]}
                                        <span class="font-medium">
                                            {entry.targetName ??
                                                entry.targetId ??
                                                ""}
                                        </span>
                                    </p>
                                    <p
                                        class="mt-1 truncate text-xs leading-5 text-muted-foreground"
                                        title={meta}
                                    >
                                        {meta}
                                    </p>
                                </div>
                                <div class="flex items-center gap-2">
                                    {#if entry.outcome === "failure"}
                                        <Badge
                                            variant="error"
                                            title={entry.errorCode ??
                                                undefined}
                                        >
                                            Failed
                                        </Badge>
                                    {:else if entry.outcome === "started"}
                                        <Badge
                                            variant="warning"
                                            title="Clowder never recorded how this ended. It may still be running."
                                        >
                                            No outcome
                                        </Badge>
                                    {/if}
                                    <time
                                        class="text-xs whitespace-nowrap text-muted-foreground"
                                        datetime={new Date(
                                            entry.createdAt,
                                        ).toISOString()}
                                        title={new Date(
                                            entry.createdAt,
                                        ).toLocaleString()}
                                    >
                                        {ago(entry.createdAt, now)}
                                    </time>
                                </div>
                            </div>
                        </li>
                    {/each}
                </ul>
            {/if}
        </CardPanel>
    </Card>
    {#if log.hasNextPage}
        <Button
            variant="outline"
            class="w-full"
            loading={log.isFetchingNextPage}
            onclick={() => log.fetchNextPage()}
        >
            Load older
        </Button>
    {/if}
{/if}
