<script lang="ts">
    import {
        Sheet,
        SheetContent,
        SheetDescription,
        SheetHeader,
        SheetTitle,
    } from "$lib/components/ui/sheet";
    import { cn, type WithElementRef } from "$lib/utils.js";
    import type { HTMLAttributes } from "svelte/elements";
    import { SIDEBAR_ID, SIDEBAR_WIDTH_MOBILE } from "./constants.js";
    import { useSidebar } from "./context.svelte.js";

    let {
        ref = $bindable(null),
        side = "left",
        variant = "sidebar",
        collapsible = "offcanvas",
        class: className,
        children,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
        side?: "left" | "right";
        variant?: "sidebar" | "floating" | "inset";
        collapsible?: "offcanvas" | "icon" | "none";
    } = $props();

    const sidebar = useSidebar();
</script>

{#if collapsible === "none"}
    <div
        class={cn(
            "flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground",
            className,
        )}
        bind:this={ref}
        {...restProps}
    >
        {@render children?.()}
    </div>
{:else if sidebar.isMobile}
    <Sheet
        bind:open={
            () => sidebar.openMobile, (v) => sidebar.setOpenMobile(v)
        }
        {...restProps}
    >
        <SheetContent
            bind:ref
            data-sidebar="sidebar"
            data-slot="sidebar"
            data-mobile="true"
            class={cn(
                "w-(--sidebar-width) bg-sidebar p-0 text-sidebar-foreground [&>button]:hidden",
                className,
            )}
            style="--sidebar-width: {SIDEBAR_WIDTH_MOBILE};"
            {side}
        >
            <SheetHeader class="sr-only">
                <SheetTitle>Sidebar</SheetTitle>
                <SheetDescription>
                    Displays the mobile sidebar.
                </SheetDescription>
            </SheetHeader>
            <div class="flex h-full w-full flex-col">
                {@render children?.()}
            </div>
        </SheetContent>
    </Sheet>
{:else}
    <div
        bind:this={ref}
        id={SIDEBAR_ID}
        class={cn(
            "group peer hidden min-h-0 min-w-0 overflow-hidden text-sidebar-foreground min-[800px]:flex",
            variant !== "floating" &&
                variant !== "inset" &&
                (side === "left" ? "border-r" : "border-l"),
            className,
        )}
        data-state={sidebar.state}
        data-collapsible={sidebar.state === "collapsed"
            ? collapsible
            : ""}
        data-variant={variant}
        data-side={side}
        data-slot="sidebar"
        inert={sidebar.inert}
        {...restProps}
    >
        <div
            data-sidebar="sidebar"
            data-slot="sidebar-inner"
            class={cn(
                "bg-sidebar group-data-[variant=floating]:rounded-lg group-data-[variant=floating]:border group-data-[variant=floating]:border-sidebar-border group-data-[variant=floating]:shadow-sm/5 flex size-full min-w-0 flex-col",
                (variant === "floating" || variant === "inset") &&
                    "p-2",
            )}
        >
            {@render children?.()}
        </div>
    </div>
{/if}
