<script lang="ts">
    import { Button } from "$lib/components/ui/button";
    import { Field } from "$lib/components/ui/field";
    import { Input } from "$lib/components/ui/input";
    import { Label } from "$lib/components/ui/label";
    import {
        ToggleGroup,
        ToggleGroupItem,
    } from "$lib/components/ui/toggle-group";
    import type {
        BuildSettings,
        BuildWith,
    } from "@clowder/uncloud/build-settings";

    let {
        service,
        settings,
        named,
        disabled,
        save,
    }: {
        service: string;
        /** The service's build settings as saved. */
        settings: BuildSettings;
        /** Whether to show the service's name, when the resource builds several. */
        named: boolean;
        disabled: boolean;
        save: (settings: BuildSettings) => Promise<void>;
    } = $props();

    const options: BuildWith[] = ["auto", "dockerfile", "railpack"];

    // Each follows the saved value until edited; saving or a refetch resets it.
    let context = $derived(settings.context);

    let dockerfile = $derived(settings.dockerfile);

    let install = $derived(settings.install);

    let build = $derived(settings.build);

    let start = $derived(settings.start);

    const edited = $derived({
        ...settings,
        context,
        dockerfile,
        install,
        build,
        start,
    });

    const changed = $derived(
        JSON.stringify(edited) !== JSON.stringify(settings),
    );

    const id = $derived(`build-${service}`);
</script>

{#snippet field(
    key: string,
    label: string,
    placeholder: string,
    value: string,
    set: (next: string) => void,
)}
    <Field class="w-full">
        <Label for="{id}-{key}">{label}</Label>
        <Input
            id="{id}-{key}"
            class="font-mono"
            {placeholder}
            {disabled}
            bind:value={() => value, set}
        />
    </Field>
{/snippet}

<form
    class="mt-3 flex flex-col gap-3"
    onsubmit={(event) => {
        event.preventDefault();
        void save(edited);
    }}
>
    <div class="flex items-center justify-between gap-4">
        {#if named}
            <span class="truncate text-sm">{service}</span>
        {/if}
        <ToggleGroup
            class="ml-auto"
            variant="outline"
            size="sm"
            aria-label={named
                ? `Build ${service} with`
                : "Build with"}
            value={[settings.buildWith]}
            onValueChange={(next) => {
                const buildWith = options.find(
                    (option) => option === next[0],
                );

                // Pressing the active button would clear the group; keep the current choice then.
                if (buildWith) void save({ ...edited, buildWith });
            }}
        >
            {#each options as option (option)}
                <ToggleGroupItem value={option} {disabled}>
                    {option}
                </ToggleGroupItem>
            {/each}
        </ToggleGroup>
    </div>

    {@render field(
        "context",
        "Directory",
        ".",
        context,
        (next) => (context = next),
    )}
    {#if settings.buildWith === "dockerfile"}
        {@render field(
            "dockerfile",
            "Dockerfile",
            "Dockerfile",
            dockerfile,
            (next) => (dockerfile = next),
        )}
    {:else if settings.buildWith === "railpack"}
        {@render field(
            "install",
            "Install command",
            "Detected",
            install,
            (next) => (install = next),
        )}
        {@render field(
            "build",
            "Build command",
            "Detected",
            build,
            (next) => (build = next),
        )}
        {@render field(
            "start",
            "Start command",
            "Detected",
            start,
            (next) => (start = next),
        )}
    {/if}
    <Button
        type="submit"
        variant="outline"
        class="self-end"
        disabled={disabled || !changed}
    >
        Save
    </Button>
</form>
