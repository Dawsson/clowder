<script lang="ts">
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
    import {
        ToggleGroup,
        ToggleGroupItem,
    } from "$lib/components/ui/toggle-group";
    import CreateClusterForm from "./create-cluster-form.svelte";
    import CreateKubernetesClusterForm from "./create-kubernetes-cluster-form.svelte";
    import ProvisionClusterForm from "./provision-cluster-form.svelte";

    let {
        open = $bindable(false),
        source = $bindable<"connect" | "server" | "kubernetes">(
            "connect",
        ),
        onprovision,
        onconnect,
    }: {
        open?: boolean;
        source?: "connect" | "server" | "kubernetes";
        onprovision: (clusterId: string) => void;
        onconnect?: () => void;
    } = $props();

    let pending = $state(false);

    let canSubmit = $state(false);

    const titles = {
        server: "Create Cluster on a New Server",
        connect: "Connect Existing Cluster",
        kubernetes: "Connect Kubernetes Cluster",
    };

    const formIds = {
        server: "provision-cluster-form",
        connect: "create-cluster-form",
        kubernetes: "create-kubernetes-cluster-form",
    };

    function connected() {
        if (onconnect) onconnect();
        else open = false;
    }
</script>

<Dialog bind:open>
    <DialogContent>
        <DialogHeader>
            <DialogTitle>{titles[source]}</DialogTitle>
            <DialogDescription>
                Clusters run your projects' resources.
            </DialogDescription>
        </DialogHeader>
        <DialogPanel class="space-y-4">
            <ToggleGroup
                variant="outline"
                size="sm"
                aria-label="Cluster setup method"
                value={[source]}
                disabled={pending}
                onValueChange={(next) => {
                    if (
                        next[0] === "server" ||
                        next[0] === "connect" ||
                        next[0] === "kubernetes"
                    )
                        source = next[0];
                }}
            >
                <ToggleGroupItem value="server">
                    New server
                </ToggleGroupItem>
                <ToggleGroupItem value="connect">
                    Existing Uncloud
                </ToggleGroupItem>
                <ToggleGroupItem value="kubernetes">
                    Kubernetes
                </ToggleGroupItem>
            </ToggleGroup>
            {#if source === "server"}
                <ProvisionClusterForm
                    formId={formIds.server}
                    bind:pending
                    bind:canSubmit
                    oncreated={onprovision}
                />
            {:else if source === "kubernetes"}
                <CreateKubernetesClusterForm
                    formId={formIds.kubernetes}
                    bind:pending
                    bind:canSubmit
                    oncreated={connected}
                />
            {:else}
                <CreateClusterForm
                    formId={formIds.connect}
                    bind:pending
                    bind:canSubmit
                    oncreated={connected}
                />
            {/if}
        </DialogPanel>
        <DialogFooter>
            <Button
                variant="outline"
                disabled={pending}
                onclick={() => {
                    open = false;
                }}
            >
                Cancel
            </Button>
            <Button
                type="submit"
                form={formIds[source]}
                loading={pending}
                disabled={!canSubmit}
            >
                {source === "server" ? "Continue" : "Connect Cluster"}
            </Button>
        </DialogFooter>
    </DialogContent>
</Dialog>
