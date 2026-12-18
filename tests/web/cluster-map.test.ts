import { expect, it } from "vite-plus/test";
import {
    columns,
    isLand,
    nearestLand,
    rows,
} from "../../apps/site/src/components/cluster-map/world";

it("knows land from sea, and nothing outside the map", () => {
    // Central Germany and the middle of the Atlantic.
    expect(isLand(74, 19)).toBe(true);
    expect(isLand(56, 28)).toBe(false);
    expect(isLand(-1, 19)).toBe(false);
    expect(isLand(columns, 19)).toBe(false);
    expect(isLand(74, rows)).toBe(false);
});

it("moves a click at sea to the closest land", () => {
    const { x, y } = nearestLand(56, 28);

    expect(isLand(x, y)).toBe(true);
    expect(nearestLand(74, 19)).toEqual({ x: 74, y: 19, distance: 0 });
});
