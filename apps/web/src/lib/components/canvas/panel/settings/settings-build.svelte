<script lang="ts">
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import {
        serviceBuildSettings,
        setServiceBuildSettings,
        type BuildSettings,
    } from "@clowder/uncloud/build-settings";
    import type { CanvasService } from "../../graph";
    import SettingsBuildService from "./settings-build-service.svelte";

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

    // Only the services that build; one the draft can't read is left out.
    const builds = $derived(
        services.flatMap(({ name }) => {
            try {
                const settings = serviceBuildSettings(
                    draftCompose,
                    name,
                );

                return settings ? [{ service: name, settings }] : [];
            } catch {
                return [];
            }
        }),
    );

    let error = $state("");

    async function save(service: string, settings: BuildSettings) {
        error = "";

        try {
            error =
                (await saveDraft(
                    setServiceBuildSettings(
                        draftCompose,
                        service,
                        settings,
                    ),
                )) ?? "";
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Unable to update the Compose file.";
        }

        return !error;
    }
</script>

{#each builds as entry (entry.service)}
    {#if builds.length > 1}
        <h4 class="text-base font-medium">{entry.service}</h4>
    {/if}
    <SettingsBuildService
        service={entry.service}
        settings={entry.settings}
        disabled={savingDraft || readOnly}
        save={(settings) => save(entry.service, settings)}
    />
{/each}
{#if error}
    <Alert variant="error">
        <AlertDescription>{error}</AlertDescription>
    </Alert>
{/if}
