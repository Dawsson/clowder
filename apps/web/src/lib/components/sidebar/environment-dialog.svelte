<!-- Creates an environment, empty or forked from another, or renames one. -->
<script lang="ts">
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import { orpc, queryClient } from "$lib/api/orpc";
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
    import { Field } from "$lib/components/ui/field";
    import { Input } from "$lib/components/ui/input";
    import { Label } from "$lib/components/ui/label";
    import {
        Select,
        SelectContent,
        SelectItem,
        SelectTrigger,
        SelectValue,
    } from "$lib/components/ui/select";
    import { createMutation } from "@tanstack/svelte-query";
    import { watch } from "runed";

    type Environment = { id: string; name: string };

    let {
        open = $bindable(false),
        projectId,
        environments,
        renaming,
    }: {
        open?: boolean;
        projectId: string;
        environments: Environment[];
        // Without one, the dialog creates.
        renaming?: Environment;
    } = $props();

    const EMPTY = "empty";

    let name = $state("");

    let source = $state(EMPTY);

    const items = $derived([
        { value: EMPTY, label: "Empty" },
        ...environments.map((environment) => ({
            value: environment.id,
            label: `Fork of ${environment.name}`,
        })),
    ]);

    watch(
        () => open,
        (isOpen, wasOpen) => {
            if (!isOpen || wasOpen === true) return;
            name = renaming?.name ?? "";
            source = EMPTY;
            create.reset();
            rename.reset();
        },
    );

    const done = async (environment: Environment) => {
        await queryClient.invalidateQueries({
            queryKey: orpc.environments.key(),
        });
        open = false;
        await goto(
            `${page.url.pathname}${environment.id === projectId ? "" : `?env=${environment.id}`}`,
        );
    };

    const create = createMutation(() =>
        orpc.environments.createEnvironment.mutationOptions({
            onSuccess: done,
        }),
    );

    const rename = createMutation(() =>
        orpc.environments.renameEnvironment.mutationOptions({
            onSuccess: done,
        }),
    );

    const pending = $derived(create.isPending || rename.isPending);

    const error = $derived(create.error ?? rename.error);

    function submit(event: SubmitEvent) {
        event.preventDefault();

        if (pending) return;

        if (renaming)
            rename.mutate({
                projectId,
                environmentId: renaming.id,
                name: name.trim(),
            });
        else
            create.mutate({
                projectId,
                name: name.trim(),
                forkFromId: source === EMPTY ? undefined : source,
            });
    }
</script>

<Dialog bind:open>
    <DialogContent>
        <DialogHeader>
            <DialogTitle>
                {renaming ? "Rename Environment" : "New Environment"}
            </DialogTitle>
        </DialogHeader>
        <DialogPanel>
            {#if error}
                <Alert variant="error" class="mb-4">
                    <AlertDescription>
                        {error.message}
                    </AlertDescription>
                </Alert>
            {/if}
            <form
                id="environment-form"
                method="POST"
                onsubmit={submit}
                class="space-y-4"
                aria-busy={pending}
            >
                <Field>
                    <Label for="environment-name" required>
                        Name
                    </Label>
                    <Input
                        id="environment-name"
                        bind:value={name}
                        required
                        maxlength={50}
                        pattern="[a-z0-9]([\-a-z0-9]*[a-z0-9])?"
                        placeholder="staging"
                        disabled={pending}
                    />
                </Field>
                {#if !renaming}
                    <Field>
                        <Label for="environment-source">
                            Start from
                        </Label>
                        <Select
                            bind:value={source}
                            {items}
                            disabled={pending}
                        >
                            <SelectTrigger
                                id="environment-source"
                                aria-label="Start from"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {#each items as item (item.value)}
                                    <SelectItem
                                        value={item.value}
                                        label={item.label}
                                    >
                                        {item.label}
                                    </SelectItem>
                                {/each}
                            </SelectContent>
                        </Select>
                    </Field>
                {/if}
            </form>
        </DialogPanel>
        <DialogFooter>
            <Button
                variant="outline"
                disabled={pending}
                onclick={() => (open = false)}
            >
                Cancel
            </Button>
            <Button
                type="submit"
                form="environment-form"
                loading={pending}
                disabled={!name.trim() || pending}
            >
                {renaming ? "Save" : "Create"}
            </Button>
        </DialogFooter>
    </DialogContent>
</Dialog>
