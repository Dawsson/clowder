<!-- The divider on the details panel's left edge: drag it to resize the panel, to the far left to fill the canvas, past the minimum to close it. -->
<script lang="ts">
    import type { PanelSize } from "./panel-size.svelte";

    let { panel }: { panel: PanelSize } = $props();

    const valueText = $derived.by(() => {
        if (panel.edge === 0) return "Closed";

        return panel.full
            ? "Full width"
            : `${Math.round(panel.edge)} pixels`;
    });

    // The panel can go away mid-drag, when its resource is deleted or the window gets narrow.
    $effect(() => panel.cancel);
</script>

<svelte:window onblur={panel.cancel} />

<!-- Centred on the edge so the grip sits on the border instead of inside the panel's frame. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    aria-label="Resize details panel"
    aria-valuemin={0}
    aria-valuemax={panel.canvasWidth}
    aria-valuenow={Math.round(panel.edge)}
    aria-valuetext={valueText}
    class={[
        "group absolute bottom-0 z-30 w-3 translate-x-1/2 touch-pan-y select-none focus-visible:outline-hidden pointer-coarse:w-6",
        panel.full ? "top-0" : "top-6",
    ]}
    style:right="{Math.min(panel.edge, panel.canvasWidth - 6)}px"
    style:cursor={panel.cursor}
    onpointerdown={panel.grab}
    onpointermove={panel.move}
    onpointerup={panel.release}
    onpointercancel={panel.cancel}
    onlostpointercapture={panel.cancel}
    onkeydown={panel.handleKeydown}
    ondblclick={panel.reset}
>
    <div
        class="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground opacity-0 group-focus-visible:opacity-100"
    ></div>
    <div
        class={[
            "absolute left-1/2 h-8 -translate-1/2 rounded-full transition-[opacity,scale,width,background-color] duration-100 ease-out forced-colors:bg-[CanvasText]! group-hover:scale-y-100 group-hover:opacity-100 group-hover:delay-60 group-focus-visible:scale-y-100 group-focus-visible:bg-foreground group-focus-visible:opacity-100 motion-reduce:scale-y-100 pointer-coarse:scale-y-100 pointer-coarse:opacity-100",
            panel.held
                ? "scale-y-100 opacity-100"
                : "scale-y-50 opacity-0",
            panel.pressed
                ? "w-1.5 bg-foreground"
                : "w-1 bg-muted-foreground",
        ]}
        style:top={panel.gripY === undefined
            ? "50%"
            : `${panel.gripY}px`}
    ></div>
</div>
