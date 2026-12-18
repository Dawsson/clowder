import { expect, it } from "vite-plus/test";
import {
    createCubicBezier,
    giveWidth,
    roundToDevicePixel,
} from "../../apps/web/src/lib/components/canvas/panel/panel-resize-math";

it("rubber-bands the edge below the minimum", () => {
    expect(giveWidth(480, 480)).toBe(480);
    expect(giveWidth(500, 480)).toBe(480);
    expect(giveWidth(360, 480)).toBeCloseTo(422, 0);
});

it("rounds grip positions to device pixels and eases snaps", () => {
    const easing = createCubicBezier(0.32, 0.72, 0, 1);

    expect(roundToDevicePixel(10.3, 2)).toBe(10.5);
    expect(easing(0)).toBe(0);
    expect(easing(1)).toBe(1);
    expect(easing(0.5)).toBeGreaterThan(0.5);
});
