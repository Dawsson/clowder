import { expect, it } from "vite-plus/test";
import {
    SIDEBAR_MAX_WIDTH,
    SIDEBAR_MIN_WIDTH,
    SIDEBAR_SNAP_EASING,
    nextKeyboardWidth,
    roundToDevicePixel,
    sidebarGiveWidth,
} from "../../apps/web/src/lib/components/ui/sidebar/sidebar-resize-math";
import { SidebarResize } from "../../apps/web/src/lib/components/ui/sidebar/sidebar-resize.svelte";

it("rubber-bands the edge below the minimum", () => {
    expect(sidebarGiveWidth(SIDEBAR_MIN_WIDTH)).toBe(0);
    expect(sidebarGiveWidth(100)).toBeCloseTo(-10.1, 1);
    expect(sidebarGiveWidth(61)).toBeCloseTo(-25.5, 1);
});

it("keeps keyboard resizing inside the minimum and maximum", () => {
    expect(nextKeyboardWidth(256, false, 1, 12)).toEqual({ collapsed: false, width: 268 });
    expect(nextKeyboardWidth(256, false, -1, 48)).toEqual({ collapsed: false, width: 208 });
    expect(nextKeyboardWidth(SIDEBAR_MIN_WIDTH, false, -1, 12)).toEqual({
        collapsed: false,
        width: SIDEBAR_MIN_WIDTH,
    });
    expect(nextKeyboardWidth(SIDEBAR_MAX_WIDTH, false, 1, 48)).toEqual({
        collapsed: false,
        width: SIDEBAR_MAX_WIDTH,
    });
    expect(nextKeyboardWidth(256, true, -1, 12).collapsed).toBe(true);
    expect(nextKeyboardWidth(256, true, 1, 12)).toEqual({
        collapsed: false,
        width: SIDEBAR_MIN_WIDTH,
    });
});

it("rounds grip positions to device pixels and eases snaps", () => {
    expect(roundToDevicePixel(10.3, 2)).toBe(10.5);
    expect(SIDEBAR_SNAP_EASING(0)).toBe(0);
    expect(SIDEBAR_SNAP_EASING(1)).toBe(1);
    expect(SIDEBAR_SNAP_EASING(0.5)).toBeGreaterThan(0.5);
});

it("handles the separator keyboard contract", () => {
    let open = true;

    const resize = new SidebarResize(false, (value) => {
        open = value;
    });

    const press = (key: string, init: KeyboardEventInit = {}) => {
        const event = {
            key,
            repeat: init.repeat ?? false,
            altKey: init.altKey ?? false,
            ctrlKey: init.ctrlKey ?? false,
            metaKey: init.metaKey ?? false,
            shiftKey: init.shiftKey ?? false,
            defaultPrevented: false,
            preventDefault() {
                this.defaultPrevented = true;
            },
        };

        // SAFETY: handleKeydown only reads these KeyboardEvent fields and calls preventDefault.
        const keyboardEvent = event as KeyboardEvent;
        resize.handleKeydown(keyboardEvent);

        return event;
    };

    press("ArrowRight");
    expect(resize.chosen).toBe(268);
    press("ArrowRight", { shiftKey: true });
    expect(resize.chosen).toBe(316);
    press("ArrowRight", { shiftKey: true });
    expect(resize.chosen).toBe(SIDEBAR_MAX_WIDTH);
    press("ArrowLeft", { altKey: true });
    expect(resize.chosen).toBe(SIDEBAR_MAX_WIDTH);
    press("End");
    expect(resize.chosen).toBe(SIDEBAR_MAX_WIDTH);
    press("Home");
    expect(resize.collapsed).toBe(true);
    expect(open).toBe(false);
    expect(resize.widthOnScreen).toBe(64);
    expect(resize.inert).toBe(false);
    expect(resize.ariaValueText).toBe("Collapsed");

    const repeat = press("Enter", { repeat: true });
    expect(repeat.defaultPrevented).toBe(true);
    expect(resize.collapsed).toBe(true);

    press("Enter");
    expect(resize.collapsed).toBe(false);
    expect(open).toBe(true);
    expect(resize.chosen).toBe(SIDEBAR_MAX_WIDTH);
});
