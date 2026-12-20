<script lang="ts">
    import { orpc } from "$lib/api/orpc";
    import { clusterImageSizes } from "./cluster-image-sizes";
    import { Compartment, StateEffect } from "@codemirror/state";
    import type { EditorView } from "@codemirror/view";
    import {
        createQueries,
        createQuery,
    } from "@tanstack/svelte-query";
    import {
        composeImages,
        imageSizes,
        type ImageSize,
    } from "./image-sizes";

    let {
        view,
        text,
        clusterId,
        projectId,
    }: {
        view: EditorView | undefined;
        // The saved Compose, so typing an image doesn't look up every prefix of it.
        text: string;
        clusterId: string;
        projectId: string;
    } = $props();

    const clusterQuery = createQuery(() =>
        clusterImageSizes(clusterId, projectId),
    );

    const images = $derived(composeImages(text));

    // Not pulled on the cluster yet, so its registry is asked instead.
    const missing = $derived(
        clusterQuery.isLoading
            ? []
            : images.filter(
                  ({ key }) => clusterQuery.data?.[key] === undefined,
              ),
    );

    const registryQueries = createQueries(() => ({
        queries: missing.map(({ image }) =>
            orpc.resources.getRegistryImageSize.queryOptions({
                input: { image },
                retry: false,
                // A miss may be a passing network error, so it is asked again sooner.
                staleTime: (query) =>
                    query.state.data == null ? 60_000 : 60 * 60_000,
            }),
        ),
    }));

    // A size that can't be found is left out rather than shown as an error.
    const sizes = $derived.by(() => {
        const sizes = new Map<string, ImageSize>();

        for (const { key } of images) {
            const size = clusterQuery.data?.[key];

            if (size !== undefined)
                sizes.set(key, { bytes: size, download: false });
            else if (clusterQuery.isLoading)
                sizes.set(key, "loading");
        }

        missing.forEach(({ key }, index) => {
            const query = registryQueries[index];

            if (query?.isLoading) sizes.set(key, "loading");
            else if (query?.data != null)
                sizes.set(key, { bytes: query.data, download: true });
        });

        return sizes;
    });

    const extension = new Compartment();

    let attached: EditorView | undefined;

    // Sizes arrive after the editor mounts, so they live in a compartment.
    $effect(() => {
        if (!view) return;
        const content = imageSizes(sizes);

        if (attached === view)
            view.dispatch({
                effects: extension.reconfigure(content),
            });
        else {
            attached = view;
            view.dispatch({
                effects: StateEffect.appendConfig.of(
                    extension.of(content),
                ),
            });
        }
    });
</script>
