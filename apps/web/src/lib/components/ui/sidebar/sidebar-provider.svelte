<script lang="ts">
    import { untrack } from "svelte";
    import type { HTMLAttributes } from "svelte/elements";
    import { TooltipProvider } from "$lib/components/ui/tooltip";
    import { cn, type WithElementRef } from "$lib/utils.js";
    import {
        SIDEBAR_COOKIE_MAX_AGE,
        SIDEBAR_COOKIE_NAME,
        SIDEBAR_WIDTH,
        SIDEBAR_WIDTH_ICON,
    } from "./constants.js";
    import { setSidebar } from "./context.svelte.js";
    import { SidebarResize } from "./sidebar-resize.svelte.js";

    let {
        ref = $bindable(null),
        open = $bindable(true),
        persist = true,
        onOpenChange = () => {},
        class: className,
        style,
        children,
        ...restProps
    }: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
        open?: boolean;
        /** Whether toggling is remembered across page loads. */
        persist?: boolean;
        onOpenChange?: (open: boolean) => void;
    } = $props();

    const resize = new SidebarResize(!open, (isOpen) => {
        open = isOpen;
        onOpenChange(isOpen);

        if (!persist) return;

        // This sets the cookie to keep the sidebar state.
        document.cookie = `${SIDEBAR_COOKIE_NAME}=${isOpen}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
    });

    const sidebar = setSidebar({
        open: () => open,
        setOpen: (value, animate = true) =>
            resize.setOpen(value, animate),
        resize,
    });

    function handleWindowKeydown(event: KeyboardEvent) {
        // An inert sidebar (the landing page's hero) answers only scripted keys, never a visitor's.
        if (event.isTrusted && ref?.closest("[inert]")) return;

        sidebar.handleShortcutKeydown(event);
        resize.handleWindowKeydown(event);
    }

    function wrapperStyle() {
        let result = `--sidebar-width: ${SIDEBAR_WIDTH}; --sidebar-width-icon: ${SIDEBAR_WIDTH_ICON};`;

        if (style) result += ` ${style}`;

        if (resize.ready)
            result += ` --rsb-width: ${resize.widthOnScreen}px;`;

        return result;
    }

    $effect(() => {
        const element = ref;

        if (!element) return;

        return untrack(() => resize.attach(element));
    });

    $effect(() => {
        const isOpen = open;
        untrack(() => resize.syncOpen(isOpen));
    });
</script>

<svelte:window
    onkeydown={handleWindowKeydown}
    onpointerdown={resize.trackPointer}
    onpointermove={resize.trackPointer}
    onpointerup={resize.trackPointer}
    onblur={resize.handleWindowBlur}
/>

<TooltipProvider delay={0}>
    <div
        data-slot="sidebar-wrapper"
        data-initial-collapsed={!resize.ready && resize.collapsed
            ? "true"
            : undefined}
        style={wrapperStyle()}
        class={cn(
            "rsb-shell group/sidebar-wrapper flex min-h-svh w-full overflow-hidden has-data-[variant=inset]:bg-sidebar",
            className,
        )}
        bind:this={ref}
        {...restProps}
    >
        {@render children?.()}
    </div>
</TooltipProvider>

<style>
    .rsb-shell {
        --rsb-width: 256px;
        --rsb-rail: 64px;
        --rsb-main-min: 140px;
        --rsb-hit: 12px;
        display: grid;
        grid-template-columns:
            min(var(--rsb-width), 100% - var(--rsb-main-min))
            minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
        position: relative;
        overflow: hidden;
    }

    .rsb-shell[data-initial-collapsed="true"] {
        grid-template-columns: var(--rsb-rail) minmax(0, 1fr);
    }

    @media (pointer: coarse) {
        .rsb-shell {
            --rsb-hit: 24px;
        }
    }

    @media (max-width: 799px) {
        .rsb-shell {
            display: flex;
        }
    }
</style>
