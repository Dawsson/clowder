<script lang="ts">
    import { orpc, queryClient } from "$lib/api/orpc";
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import { Card, CardPanel } from "$lib/components/ui/card";
    import { Label } from "$lib/components/ui/label";
    import { Skeleton } from "$lib/components/ui/skeleton";
    import { Switch } from "$lib/components/ui/switch";
    import {
        createMutation,
        createQuery,
    } from "@tanstack/svelte-query";

    const settingsQuery = createQuery(() =>
        orpc.admin.getSettings.queryOptions({ staleTime: 0 }),
    );

    const update = createMutation(() =>
        orpc.admin.updateSettings.mutationOptions({
            // Awaited, so the switch shows the new value until the stored one arrives.
            onSettled: () =>
                queryClient.invalidateQueries({
                    queryKey: orpc.admin.getSettings.key(),
                }),
        }),
    );

    const signupsEnabled = $derived(
        update.isPending
            ? update.variables.signupsEnabled
            : (settingsQuery.data?.signupsEnabled ?? false),
    );

    const error = $derived(update.error ?? settingsQuery.error);
</script>

<svelte:head><title>Admin settings / Clowder</title></svelte:head>

<div class="mx-auto w-full max-w-2xl space-y-4 pt-6">
    {#if error}
        <Alert variant="error">
            <AlertDescription>{error.message}</AlertDescription>
        </Alert>
    {/if}
    <Card>
        <CardPanel>
            <div class="flex items-center justify-between gap-4">
                <div class="space-y-1">
                    <Label for="signups-enabled">
                        Allow user signups
                    </Label>
                    <p
                        id="signups-description"
                        class="text-sm text-muted-foreground"
                    >
                        When off, only people with an invite can
                        create an account.
                    </p>
                </div>
                {#if settingsQuery.isPending}
                    <Skeleton loading label="Loading settings">
                        <div
                            class="h-4.5 w-7.5 rounded-full bg-muted"
                        ></div>
                    </Skeleton>
                {:else}
                    <Switch
                        id="signups-enabled"
                        bind:checked={
                            () => signupsEnabled,
                            (next) =>
                                update.mutate({
                                    signupsEnabled: next,
                                })
                        }
                        disabled={!settingsQuery.data ||
                            update.isPending}
                        aria-describedby="signups-description"
                    />
                {/if}
            </div>
        </CardPanel>
    </Card>
</div>
