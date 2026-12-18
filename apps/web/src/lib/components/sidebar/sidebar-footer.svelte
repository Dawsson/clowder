<script lang="ts">
    import {
        SidebarMenu,
        SidebarMenuItem,
    } from "$lib/components/ui/sidebar";
    import UserMenu from "./user-menu.svelte";

    let {
        user,
    }: {
        user: {
            name: string;
            email: string;
            image?: string | null;
            role?: string | null;
        };
    } = $props();
</script>

<SidebarMenu>
    <SidebarMenuItem><UserMenu {user} /></SidebarMenuItem>
</SidebarMenu>
<div
    class="flex items-center justify-between border-t border-sidebar-border px-2 pt-3 pb-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden"
>
    <!-- A mask, so the wordmark takes the text color of the app's theme. -->
    <a
        href="https://clowder.run"
        target="_blank"
        rel="noopener"
        aria-label="Clowder website (opens in a new tab)"
        class="aspect-[316/70] h-4 bg-current mask-[url(/clowder-wordmark.svg)] mask-contain mask-no-repeat transition-colors hover:text-foreground focus-visible:text-foreground"
    ></a>
    <span
        title={__GIT_COMMIT__
            ? `Commit ${__GIT_COMMIT__}`
            : undefined}
    >
        v{__APP_VERSION__}
    </span>
</div>
