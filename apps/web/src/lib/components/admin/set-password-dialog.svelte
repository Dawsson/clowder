<script lang="ts">
    import { authClient } from "$lib/api/auth-client";
    import {
        Alert,
        AlertDescription,
    } from "$lib/components/ui/alert";
    import { Button } from "$lib/components/ui/button";
    import {
        Dialog,
        DialogContent,
        DialogDescription,
        DialogFooter,
        DialogHeader,
        DialogPanel,
        DialogTitle,
    } from "$lib/components/ui/dialog";
    import { Field } from "$lib/components/ui/field";
    import { Input } from "$lib/components/ui/input";
    import { Label } from "$lib/components/ui/label";
    import { createMutation } from "@tanstack/svelte-query";

    let {
        user,
        onclose,
    }: {
        user: { id: string; email: string };
        onclose: () => void;
    } = $props();

    let newPassword = $state("");

    const save = createMutation(() => ({
        mutationFn: async () => {
            const changed = await authClient.admin.setUserPassword({
                userId: user.id,
                newPassword,
            });

            if (changed.error)
                throw new Error(
                    changed.error.message ??
                        "Unable to set the password.",
                );

            // Whoever knew the old password must not stay signed in.
            const signedOut =
                await authClient.admin.revokeUserSessions({
                    userId: user.id,
                });

            if (signedOut.error)
                throw new Error(
                    "The password was set, but signing them out failed. Try again.",
                );
        },
        onSuccess: onclose,
    }));
</script>

<Dialog
    bind:open={
        () => true,
        (open) => {
            if (!open && !save.isPending) onclose();
        }
    }
>
    <DialogContent>
        <DialogHeader>
            <DialogTitle>Set password</DialogTitle>
            <DialogDescription class="break-words">
                {user.email} will be signed out everywhere. Send them the
                new password yourself.
            </DialogDescription>
        </DialogHeader>
        <form
            class="contents"
            aria-busy={save.isPending}
            onsubmit={(event) => {
                event.preventDefault();

                if (!save.isPending) save.mutate();
            }}
        >
            <DialogPanel class="space-y-4">
                <Field>
                    <Label for="admin-new-password">
                        New password
                    </Label>
                    <Input
                        id="admin-new-password"
                        type="password"
                        autocomplete="new-password"
                        bind:value={newPassword}
                        required
                        minlength={8}
                        maxlength={128}
                        disabled={save.isPending}
                    />
                </Field>
                {#if save.error}
                    <Alert variant="error">
                        <AlertDescription>
                            {save.error.message}
                        </AlertDescription>
                    </Alert>
                {/if}
            </DialogPanel>
            <DialogFooter>
                <Button
                    type="button"
                    variant="outline"
                    disabled={save.isPending}
                    onclick={onclose}
                >
                    Cancel
                </Button>
                <Button type="submit" loading={save.isPending}>
                    Set password
                </Button>
            </DialogFooter>
        </form>
    </DialogContent>
</Dialog>
