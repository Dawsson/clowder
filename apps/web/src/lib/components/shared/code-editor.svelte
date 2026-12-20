<script lang="ts">
    import type { EditorView } from "@codemirror/view";
    import { Skeleton } from "$lib/components/ui/skeleton";
    import { onMount } from "svelte";
    import type {
        CodeEditorHandle,
        CodeEditorLanguage,
    } from "./code-editor-engine";

    let {
        value = $bindable(""),
        language = "yaml",
        label = "Docker Compose YAML",
        hideEnvValues = false,
        readOnly = false,
        fill = false,
        view = $bindable(),
    }: {
        value?: string;
        // "text" is plain: config files of any format.
        language?: CodeEditorLanguage;
        label?: string;
        hideEnvValues?: boolean;
        readOnly?: boolean;
        // Stretch to the parent's height instead of the default 22-32rem scroll area.
        fill?: boolean;
        // Exposed so callers can attach editor extensions (see env references).
        view?: EditorView;
    } = $props();

    let container: HTMLDivElement;

    let handle = $state<CodeEditorHandle>();

    onMount(() => {
        let destroyed = false;

        void import("./code-editor-engine").then(
            ({ mountCodeEditor }) => {
                if (destroyed || !container) return;

                const mounted = mountCodeEditor(
                    container,
                    value,
                    language,
                    label,
                    readOnly,
                    fill,
                    (next) => {
                        value = next;
                    },
                );

                handle = mounted;
                view = mounted.view;
            },
        );

        return () => {
            destroyed = true;
            handle?.destroy();
            handle = undefined;
            view = undefined;
        };
    });

    $effect(() => {
        handle?.setReadOnly(readOnly);
    });

    $effect(() => {
        handle?.setValue(value);
    });
</script>

<div
    class:h-full={fill}
    class:hide-env-values={language === "env" && hideEnvValues}
>
    {#if !handle}
        <Skeleton loading label={`Loading ${label}`}>
            <div
                class={fill
                    ? "h-full min-h-48 w-full p-4"
                    : "h-88 w-full p-4"}
            >
                <div class="space-y-2.5 font-mono text-xs">
                    <p class="w-40">services:</p>
                    <p class="w-56 pl-4">app: image</p>
                    <p class="w-48 pl-8">ports: 8080</p>
                </div>
            </div>
        </Skeleton>
    {/if}
    <div bind:this={container} class:h-full={fill}></div>
</div>

<style>
    .hide-env-values :global(.cm-env-value) {
        filter: blur(5px);
    }
</style>
