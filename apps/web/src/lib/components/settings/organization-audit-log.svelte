<script lang="ts">
    import { orpc } from "$lib/api/orpc";
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import { Badge } from "$lib/components/ui/badge";
    import { Button } from "$lib/components/ui/button";
    import { Card, CardPanel } from "$lib/components/ui/card";
    import {
        ComboboxCollection,
        ComboboxEmpty,
        ComboboxInput,
        ComboboxItem,
        ComboboxList,
        ComboboxPopup,
        ComboboxPrimitive,
    } from "$lib/components/ui/combobox";
    import {
        Empty,
        EmptyHeader,
        EmptyMedia,
        EmptyTitle,
    } from "$lib/components/ui/empty";
    import { Separator } from "$lib/components/ui/separator";
    import { Skeleton } from "$lib/components/ui/skeleton";
    import { ago } from "$lib/format";
    import {
        auditActions,
        type AuditAction,
    } from "@clowder/db/audit-actions";
    import {
        createInfiniteQuery,
        createQuery,
    } from "@tanstack/svelte-query";
    import {
        parseAsString,
        parseAsStringLiteral,
        useQueryStates,
    } from "nuqs-svelte";
    import ClockCounterClockwise from "phosphor-svelte/lib/ClockCounterClockwiseIcon";
    import KeyRound from "phosphor-svelte/lib/KeyIcon";
    import User from "phosphor-svelte/lib/UserIcon";
    import { onMount } from "svelte";
    import SettingsSection from "./settings-section.svelte";

    // SAFETY: Object.keys returns exactly the keys of this literal.
    const actions = Object.keys(auditActions) as AuditAction[];

    const filters = useQueryStates(
        {
            actor: parseAsString,
            action: parseAsStringLiteral(actions),
        },
        { shallow: true, scroll: false },
    );

    const log = createInfiniteQuery(() =>
        orpc.audit.list.infiniteOptions({
            input: (cursor: number | undefined) => ({
                cursor,
                actorId: filters.actor.current ?? undefined,
                action: filters.action.current ?? undefined,
            }),
            initialPageParam: undefined,
            getNextPageParam: (page) => page.nextCursor ?? undefined,
            // Whoever opens the log wants what just happened.
            staleTime: 0,
        }),
    );

    const actorsQuery = createQuery(() =>
        orpc.audit.actors.queryOptions({ staleTime: 0 }),
    );

    const entries = $derived(
        log.data?.pages.flatMap((page) => page.entries) ?? [],
    );

    const actorNames = $derived(
        new Map(
            actorsQuery.data?.map((actor) => [
                actor.id,
                actor.email ?? actor.name ?? "Unnamed key",
            ]),
        ),
    );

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

{#snippet filter(
    label: string,
    items: string[],
    nameOf: (item: string) => string,
    value: string | null,
    onchange: (value: string | null) => void,
)}
    <div class="min-w-48 flex-1">
        <ComboboxPrimitive.Root
            {items}
            itemToStringLabel={nameOf}
            bind:value={() => value, (next) => onchange(next ?? null)}
        >
            <ComboboxInput
                aria-label={label}
                placeholder={label}
                showClear={value !== null}
                clearProps={{ "aria-label": `Clear ${label}` }}
            />
            <ComboboxPopup>
                <ComboboxEmpty>No matches</ComboboxEmpty>
                <ComboboxList>
                    <ComboboxCollection>
                        {#snippet children(item: string)}
                            <ComboboxItem value={item}>
                                <span class="truncate">
                                    {nameOf(item)}
                                </span>
                            </ComboboxItem>
                        {/snippet}
                    </ComboboxCollection>
                </ComboboxList>
            </ComboboxPopup>
        </ComboboxPrimitive.Root>
    </div>
{/snippet}

<SettingsSection
    title="Audit log"
    description="Who changed what in this organization, for the past year."
>
    <div class="flex flex-wrap gap-2">
        {@render filter(
            "Filter by person or key",
            [...actorNames.keys()],
            (id) => actorNames.get(id) ?? id,
            filters.actor.current,
            (actor) => filters.set({ actor }),
        )}
        {@render filter(
            "Filter by action",
            actions,
            // SAFETY: The items are the keys of auditActions.
            (action) => auditActions[action as AuditAction],
            filters.action.current,
            (action) =>
                filters.set({
                    // SAFETY: The items are the keys of auditActions.
                    action: action as AuditAction | null,
                }),
        )}
    </div>
    {#if log.error}
        <Alert variant="error">
            <AlertDescription>{log.error.message}</AlertDescription>
        </Alert>
    {/if}
    {#if log.isSuccess && entries.length === 0}
        <Empty class="rounded-xl border border-dashed border-border">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <ClockCounterClockwise aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>
                    {filters.actor.current || filters.action.current
                        ? "No matching entries"
                        : "Nothing recorded yet"}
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
                                            {auditActions[
                                                entry.action
                                            ]}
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
                                    <div
                                        class="flex items-center gap-2"
                                    >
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
                                            {ago(
                                                entry.createdAt,
                                                now,
                                            )}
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
</SettingsSection>
