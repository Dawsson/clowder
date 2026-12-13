<script lang="ts">
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import {
        ToggleGroup,
        ToggleGroupItem,
    } from "$lib/components/ui/toggle-group";
    import {
        serviceBuildWith,
        setServiceBuildWith,
        type BuildWith,
    } from "@clowder/uncloud/build-with";
    import type { CanvasService } from "../../graph";
    import SettingsTitle from "./settings-title.svelte";

    let {
        services,
        draftCompose,
        readOnly,
        savingDraft,
        saveDraft,
    }: {
        services: CanvasService[];
        draftCompose: string;
        readOnly: boolean;
        savingDraft: boolean;
        /** Saves the Compose draft; resolves to the error message, or null once saved. */
        saveDraft: (compose: string) => Promise<string | null>;
    } = $props();

    const options: BuildWith[] = ["auto", "dockerfile", "railpack"];

    // Only the services that build; one the draft can't read is left out.
    const builds = $derived(
        services.flatMap(({ name }) => {
            try {
                const buildWith = serviceBuildWith(
                    draftCompose,
                    name,
                );

                return buildWith
                    ? [{ service: name, buildWith }]
                    : [];
            } catch {
                return [];
            }
        }),
    );

    let error = $state("");

    async function setBuildWith(service: string, value: string) {
        const buildWith = options.find((option) => option === value);

        if (!buildWith) return;

        try {
            error =
                (await saveDraft(
                    setServiceBuildWith(
                        draftCompose,
                        service,
                        buildWith,
                    ),
                )) ?? "";
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Unable to update the Compose file.";
        }
    }
</script>

{#snippet toggle(service: string, current: BuildWith)}
    <ToggleGroup
        variant="outline"
        size="sm"
        aria-label={builds.length === 1
            ? "Build with"
            : `Build ${service} with`}
        value={[current]}
        onValueChange={(next) => {
            // Pressing the active button would clear the group; keep the current choice then.
            if (next[0]) void setBuildWith(service, next[0]);
        }}
    >
        {#each options as option (option)}
            <ToggleGroupItem
                value={option}
                disabled={savingDraft || readOnly}
            >
                {option}
            </ToggleGroupItem>
        {/each}
    </ToggleGroup>
{/snippet}

{#if builds.length > 0}
    <div>
        {#if builds.length === 1}
            <div class="flex items-center justify-between gap-4">
                <SettingsTitle
                    text={"Build With"}
                    description={"auto uses the Dockerfile when the repository has one, else Railpack."}
                />
                {@render toggle(
                    builds[0]!.service,
                    builds[0]!.buildWith,
                )}
            </div>
        {:else}
            <SettingsTitle
                text={"Build With"}
                description={"auto uses the Dockerfile when the repository has one, else Railpack."}
            />
            {#each builds as entry (entry.service)}
                <div
                    class="mt-3 flex items-center justify-between gap-4"
                >
                    <span class="truncate text-sm">
                        {entry.service}
                    </span>
                    {@render toggle(entry.service, entry.buildWith)}
                </div>
            {/each}
        {/if}
        {#if error}
            <Alert variant="error" class="mt-3">
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        {/if}
    </div>
{/if}
