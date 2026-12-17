<script lang="ts">
    import { useSidebar } from "./context.svelte.js";
    import { SIDEBAR_ID } from "./constants.js";
    import { SIDEBAR_MAX_WIDTH } from "./sidebar-resize-math";

    const sidebar = useSidebar();

    const resize = sidebar.resize;

    let handle = $state<HTMLDivElement>();

    $effect(() => {
        if (!handle) return;

        const element = handle;
        resize.setHandle(element);

        return () => resize.clearHandle(element);
    });

    $effect(() => {
        if (!resize.pointerDown) return;

        const root = document.documentElement;
        const previousCursor = root.style.cursor;
        const previousUserSelect = root.style.userSelect;
        root.style.cursor = resize.cursor;
        root.style.userSelect = "none";

        return () => {
            root.style.cursor = previousCursor;
            root.style.userSelect = previousUserSelect;
        };
    });
</script>

{#if resize.ready}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
        bind:this={handle}
        role="separator"
        tabindex="0"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-controls={SIDEBAR_ID}
        aria-valuemin="0"
        aria-valuemax={SIDEBAR_MAX_WIDTH}
        aria-valuenow={resize.ariaNow}
        aria-valuetext={resize.ariaValueText}
        class="rsb-handle"
        data-revealed={resize.showGrip ? "true" : "false"}
        data-pressed={resize.pressed ? "true" : "false"}
        data-line-hidden={resize.lineHidden ? "true" : "false"}
        data-cursor={resize.cursor}
        data-pointer={resize.gripY !== null ? "true" : "false"}
        style={resize.gripY !== null
            ? `--rsb-pointer-y: ${resize.gripY}px`
            : undefined}
        onpointerdown={resize.handlePointerDown}
        onpointermove={resize.handlePointerMove}
        onpointerup={resize.handlePointerUp}
        onpointercancel={resize.handlePointerCancel}
        onlostpointercapture={resize.handleLostPointerCapture}
        onpointerleave={resize.handlePointerLeave}
        onkeydown={resize.handleKeydown}
        ondblclick={resize.handleDoubleClick}
    >
        <span class="rsb-grip" aria-hidden="true"></span>
    </div>
{/if}

<style>
    .rsb-handle {
        position: absolute;
        top: 0;
        bottom: 0;
        left: calc(var(--rsb-hit) / -2);
        width: var(--rsb-hit);
        z-index: 20;
        cursor: col-resize;
        touch-action: pan-y;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
        transform: translateX(
            max(var(--rsb-width), var(--rsb-hit) / 2)
        );
        outline: none;
    }

    .rsb-handle[data-cursor="e-resize"] {
        cursor: e-resize;
    }

    .rsb-handle[data-cursor="w-resize"] {
        cursor: w-resize;
    }

    .rsb-handle::before {
        content: "";
        position: absolute;
        top: 0;
        bottom: 0;
        left: calc(50% - 0.5px);
        width: 1px;
        background-color: var(--sidebar-border);
        transition: background-color 120ms ease-out;
    }

    .rsb-handle[data-line-hidden="true"]::before {
        opacity: 0;
    }

    .rsb-grip {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 4px;
        height: 32px;
        translate: -50% -50%;
        border-radius: 999px;
        background-color: var(--muted-foreground);
        opacity: 0;
        scale: 1 0.5;
        transition:
            opacity 100ms ease-out,
            scale 100ms cubic-bezier(0.23, 1, 0.32, 1),
            width 100ms cubic-bezier(0.23, 1, 0.32, 1),
            background-color 120ms ease-out;
    }

    .rsb-handle[data-pointer="true"] .rsb-grip {
        top: var(--rsb-pointer-y, 50%);
    }

    .rsb-handle[data-revealed="true"] .rsb-grip {
        opacity: 1;
        scale: 1 1;
        transition:
            opacity 120ms ease-out 60ms,
            scale 120ms cubic-bezier(0.23, 1, 0.32, 1) 60ms,
            width 100ms cubic-bezier(0.23, 1, 0.32, 1),
            background-color 120ms ease-out;
    }

    .rsb-handle[data-pressed="true"] .rsb-grip {
        width: 6px;
        background-color: var(--foreground);
    }

    .rsb-handle:focus {
        outline: none;
    }

    .rsb-handle:focus::before {
        background-color: var(--foreground);
        transition: none;
    }

    .rsb-handle:focus .rsb-grip {
        top: 50%;
        opacity: 1;
        scale: 1 1;
        background-color: var(--foreground);
        transition: none;
    }

    @media (hover: none) {
        .rsb-grip {
            top: 50% !important;
            opacity: 1;
            scale: 1 1;
        }
    }

    @media (max-width: 799px) {
        .rsb-handle {
            display: none;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .rsb-grip {
            scale: 1 1;
            transition:
                opacity 100ms ease-out,
                background-color 120ms ease-out;
        }

        .rsb-handle[data-revealed="true"] .rsb-grip {
            scale: 1 1;
            transition:
                opacity 120ms ease-out 60ms,
                background-color 120ms ease-out;
        }

        .rsb-handle[data-pressed="true"] .rsb-grip {
            width: 6px;
            transition:
                opacity 100ms ease-out,
                background-color 120ms ease-out;
        }
    }

    @media (forced-colors: active) {
        .rsb-handle::before {
            background-color: CanvasText;
        }

        .rsb-grip {
            background-color: CanvasText;
        }

        .rsb-handle:focus::before {
            background-color: Highlight;
        }

        .rsb-handle:focus .rsb-grip {
            background-color: Highlight;
        }
    }
</style>
