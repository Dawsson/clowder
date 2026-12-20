<script lang="ts">
    import { page } from "$app/state";
    import AppShell from "$lib/components/sidebar/app-shell.svelte";
    import AppSidebar from "$lib/components/sidebar/sidebar.svelte";
    import { isProjectView } from "$lib/components/sidebar/nav-sections";
    import { restoreScroll } from "$lib/components/sidebar/restore-scroll";
    import SearchPaletteHost from "$lib/components/search/search-palette-host.svelte";
    import type AdminSidebarType from "$lib/components/sidebar/admin-sidebar.svelte";
    import type ProjectSidebarType from "$lib/components/sidebar/project-sidebar.svelte";

    const { children, data } = $props();

    let scroller = $state<HTMLElement>();

    // The shell scrolls instead of the window, so SvelteKit can't restore its position on back.
    export const snapshot = {
        capture: () => scroller?.scrollTop ?? 0,
        restore: (top: number) => {
            if (scroller) restoreScroll(scroller, top);
        },
    };

    const isAdminRoute = $derived(
        page.url.pathname === "/admin" ||
            page.url.pathname.startsWith("/admin/"),
    );

    const isProjectRoute = $derived(isProjectView(page.route.id));

    let AdminSidebar = $state<typeof AdminSidebarType>();

    let ProjectSidebar = $state<typeof ProjectSidebarType>();

    $effect(() => {
        if (isAdminRoute && !AdminSidebar) {
            void import("$lib/components/sidebar/admin-sidebar.svelte").then(
                (mod) => {
                    AdminSidebar = mod.default;
                },
            );
        }
    });

    $effect(() => {
        if (isProjectRoute && !ProjectSidebar) {
            void import("$lib/components/sidebar/project-sidebar.svelte").then(
                (mod) => {
                    ProjectSidebar = mod.default;
                },
            );
        }
    });

    const fullPage = $derived(
        page.route.id === "/(app)/deployments/[deploymentId]" ||
            page.route.id === "/(app)/observability" ||
            page.route.id === "/(app)/observability/services" ||
            page.route.id === "/(app)/observability/logs",
    );
</script>

<AppShell
    {children}
    bind:scroller
    fullWidth={fullPage ||
        page.url.pathname === "/" ||
        page.url.pathname === "/deployments" ||
        page.url.pathname === "/observability" ||
        page.url.pathname.startsWith("/observability/") ||
        page.route.id === "/(app)/projects/[projectId]/metrics"}
    fullHeight={fullPage}
    bleed={page.route.id === "/(app)/projects/[projectId]/canvas"}
>
    {#snippet sidebar()}
        {#if isAdminRoute}
            {#if AdminSidebar}
                <AdminSidebar user={data.user} />
            {/if}
        {:else if isProjectRoute}
            {#if ProjectSidebar}
                <ProjectSidebar user={data.user} />
            {/if}
        {:else}
            <AppSidebar
                user={data.user}
                organizations={data.organizations}
                activeOrganizationId={data.activeOrganizationId}
            />
        {/if}
    {/snippet}
</AppShell>

<SearchPaletteHost />
