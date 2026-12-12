<script lang="ts">
    import { cn } from "$lib/utils";

    let {
        provider,
        class: className,
    }: { provider: string; class?: string } = $props();

    const icons = new Map([
        ["forgejo", "/icons/forgejo.svg"],
        ["gitlab", "/icons/gitlab.svg"],
        ["gitea", "/icons/gitea.svg"],
        ["bitbucket", "/icons/bitbucket.svg"],
        ["gitee", "/icons/gitee.svg"],
        ["gitcafe", "/icons/gitcafe.svg"],
        ["pushin", "/icons/pushin.png"],
        ["upstream", "/icons/upstream.svg"],
    ]);
</script>

{#if provider === "github"}
    <img
        src="/icons/github-light.svg"
        alt=""
        aria-hidden="true"
        class={cn("size-4 shrink-0 dark:hidden", className)}
    />
    <img
        src="/icons/github-dark.svg"
        alt=""
        aria-hidden="true"
        class={cn("hidden size-4 shrink-0 dark:block", className)}
    />
{:else}
    <img
        src={icons.get(provider) ?? "/icons/git.svg"}
        alt=""
        aria-hidden="true"
        class={cn("size-4 shrink-0", className)}
    />
{/if}
