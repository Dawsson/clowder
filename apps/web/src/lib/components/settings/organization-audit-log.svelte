<script lang="ts">
    import { orpc } from "$lib/api/orpc";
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
        auditActions,
        organizationAuditActions,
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
    import AuditLogList from "./audit-log-list.svelte";
    import SettingsSection from "./settings-section.svelte";

    const filters = useQueryStates(
        {
            actor: parseAsString,
            action: parseAsStringLiteral(organizationAuditActions),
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
            organizationAuditActions,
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
    <AuditLogList
        {log}
        {entries}
        emptyTitle={filters.actor.current || filters.action.current
            ? "No matching entries"
            : "Nothing recorded yet"}
    />
</SettingsSection>
