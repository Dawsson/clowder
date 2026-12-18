<script lang="ts">
    import { buttonVariants } from "$lib/components/ui/button";

    const installCommand =
        "curl -fsSL https://raw.githubusercontent.com/clowder-run/Clowder/master/scripts/install.sh | bash";

    let copied = $state(false);

    async function copy() {
        await navigator.clipboard.writeText(installCommand);
        copied = true;
        setTimeout(() => (copied = false), 1500);
    }
</script>

<div
    class="flex items-center gap-3 rounded-xl border bg-fd-card py-2 pr-2 pl-4"
>
    <code
        class="min-w-0 flex-1 overflow-x-auto font-mono text-[13px] whitespace-nowrap"
    >
        {installCommand}
    </code>
    <button
        type="button"
        onclick={copy}
        class={buttonVariants({ variant: "outline" })}
    >
        {copied ? "Copied" : "Copy"}
    </button>
</div>
