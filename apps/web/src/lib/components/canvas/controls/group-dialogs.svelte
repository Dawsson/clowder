<script lang="ts">
    import ResourceIconLinkDialog from "$lib/components/projects/resource-icon-link-dialog.svelte";
    import ResourceIconUploadDialog from "$lib/components/projects/resource-icon-upload-dialog.svelte";
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import { Button } from "$lib/components/ui/button";
    import {
        Dialog,
        DialogContent,
        DialogFooter,
        DialogHeader,
        DialogPanel,
        DialogTitle,
    } from "$lib/components/ui/dialog";
    import { Input } from "$lib/components/ui/input";
    import { client, orpc, queryClient } from "$lib/api/orpc";
    import type { GroupAction } from "../context";
    import type { CanvasGroup, CanvasResource } from "../graph";
    import TransferDialog from "./transfer-dialog.svelte";

    let {
        projectId,
        action,
        group,
        resource,
        members,
        onclose,
    }: {
        projectId: string;
        /** Undefined closes every dialog. */
        action: GroupAction | undefined;
        /** The frame whose menu opened an icon dialog. */
        group: CanvasGroup | undefined;
        /** The card whose menu opened a new group or a transfer. */
        resource: CanvasResource | undefined;
        /** The resources in `group`, for a group transfer. */
        members: CanvasResource[];
        onclose: () => void;
    } = $props();

    // Rename happens in place on the frame or in the settings; only a new group is named here.
    const naming = $derived(
        action === "new-group" && resource !== undefined,
    );

    let name = $state("");

    let saving = $state(false);

    let error = $state("");

    $effect(() => {
        if (naming) name = "";
    });

    async function refresh() {
        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: orpc.resources.listGroups.key(),
            }),
            queryClient.invalidateQueries({
                queryKey: orpc.resources.listResources.key(),
            }),
        ]);
    }

    // updateGroup and updateDetails replace every field, so the ones not being edited are sent unchanged.
    async function updateIcon(icon: string) {
        if (group)
            await client.resources.updateGroup({
                projectId,
                groupId: group.id,
                name: group.name,
                icon,
            });
        else if (resource)
            await client.resources.updateDetails({
                projectId,
                resourceId: resource.id,
                name: resource.name,
                description: resource.description ?? undefined,
                icon,
            });

        await refresh();
    }

    async function save() {
        saving = true;
        error = "";

        try {
            if (resource)
                await client.resources.createGroup({
                    projectId,
                    name: name.trim(),
                    resourceIds: [resource.id],
                });

            await refresh();
            onclose();
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Could not save.";
        } finally {
            saving = false;
        }
    }
</script>

<Dialog
    bind:open={
        () => naming,
        (open) => {
            if (!open) onclose();
        }
    }
>
    <DialogContent class="max-w-md">
        <form
            class="contents"
            onsubmit={(event) => {
                event.preventDefault();
                void save();
            }}
        >
            <DialogHeader>
                <DialogTitle>New group</DialogTitle>
            </DialogHeader>
            <DialogPanel class="space-y-3">
                <Input
                    bind:value={name}
                    aria-label="Group name"
                    placeholder="Backend"
                    maxlength={100}
                    autofocus
                />
                {#if error}
                    <Alert variant="error">
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                {/if}
            </DialogPanel>
            <DialogFooter>
                <Button
                    variant="outline"
                    type="button"
                    onclick={onclose}
                >
                    Cancel
                </Button>
                <Button
                    type="submit"
                    loading={saving}
                    disabled={saving || !name.trim()}
                >
                    Create
                </Button>
            </DialogFooter>
        </form>
    </DialogContent>
</Dialog>

{#if group && (action === "move" || action === "copy" || action === "duplicate")}
    <TransferDialog
        mode={action === "move" ? "move" : "copy"}
        duplicate={action === "duplicate"}
        {projectId}
        {group}
        {members}
        {onclose}
    />
{:else if resource && (action === "move" || action === "copy")}
    <TransferDialog mode={action} {projectId} {resource} {onclose} />
{:else if resource && action === "duplicate"}
    <TransferDialog
        mode="copy"
        duplicate
        {projectId}
        {resource}
        {onclose}
    />
{/if}

<ResourceIconUploadDialog
    bind:open={
        () =>
            action === "icon-upload" &&
            (group !== undefined || resource !== undefined),
        (open) => {
            if (!open) onclose();
        }
    }
    onselect={updateIcon}
/>

<ResourceIconLinkDialog
    bind:open={
        () =>
            action === "icon-link" &&
            (group !== undefined || resource !== undefined),
        (open) => {
            if (!open) onclose();
        }
    }
    currentIcon={group?.icon ?? resource?.icon ?? ""}
    onselect={updateIcon}
/>
